import inquirer from 'inquirer';
import nock from 'nock';
import { setTimeout } from 'timers/promises';
import { afterAll, afterEach, beforeEach, expect, test, vi } from 'vitest';
import { getUserConfig, resetUserConfig, setupMocks } from './util/config.ts';

const clearMocks = setupMocks();

// timeout for IO/net
const IO_TIMEOUT = 50;

const second = 'http://second.example.com';
const container = (name: string, project: string) => ({
  Id: name,
  Name: `/${name}`,
  Config: { Labels: { 'exoframe.project': project } },
  State: { Status: 'Up 10 minutes' },
  NetworkSettings: { Networks: { exoframe: { Aliases: null } } },
});

let program;
beforeEach(async () => {
  const { updateConfig } = await import('../src/config/index.ts');
  await updateConfig({ endpoints: [{ endpoint: second, user: { username: 'admin' }, token: 'second-token' }] });
  const { createProgram } = await import('../src/index.ts');
  program = await createProgram();
});
afterEach(async () => {
  vi.restoreAllMocks();
  nock.cleanAll();
  await resetUserConfig();
});
afterAll(() => clearMocks());

const logLines = (consoleSpy) => consoleSpy.mock.calls.map((args) => args.join(' '));

test('Should list deployments from every endpoint, even when one fails', async () => {
  const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  nock('http://localhost:8080').get('/list').reply(500);
  const secondServer = nock(second)
    .matchHeader('authorization', 'Bearer second-token')
    .get('/list')
    .reply(200, { containers: [container('web', 'site')] });

  await program.parseAsync(['list'], { from: 'user' });
  await setTimeout(IO_TIMEOUT);

  expect(secondServer.isDone()).toBeTruthy();
  const lines = logLines(consoleSpy);
  expect(lines[0]).toMatch(/^Error while getting list from http:\/\/localhost:8080: /);
  expect(lines[1]).toBe(`1 deployments found on ${second}:\n`);
});

test('Should list only the endpoint picked by host', async () => {
  const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  nock(second).get('/list').reply(200, { containers: [] });

  await program.parseAsync(['list', '-e', 'second.example.com'], { from: 'user' });
  await setTimeout(IO_TIMEOUT);

  expect(logLines(consoleSpy)).toEqual([`No deployments found on ${second}!`]);
});

test('Should search other endpoints when the current one is logged out', async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  const { updateConfig } = await import('../src/config/index.ts');
  await updateConfig({ user: undefined, token: undefined });
  nock(second)
    .get('/list')
    .reply(200, { containers: [container('web', 'site')] });
  const removeServer = nock(second).matchHeader('authorization', 'Bearer second-token').post('/remove/site').reply(204);

  await program.parseAsync(['remove', 'site'], { from: 'user' });
  await setTimeout(IO_TIMEOUT);

  expect(removeServer.isDone()).toBeTruthy();
});

test('Should get logs from the endpoint running the deployment', async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  nock('http://localhost:8080')
    .get('/list')
    .reply(200, { containers: [container('other', 'other')] });
  nock(second)
    .get('/list')
    .reply(200, { containers: [container('web', 'site')] });
  const logsServer = nock(second)
    .matchHeader('authorization', 'Bearer second-token')
    .get('/logs/site')
    .query(true)
    .reply(200, '');

  await program.parseAsync(['logs', 'site'], { from: 'user' });
  await setTimeout(IO_TIMEOUT);

  expect(logsServer.isDone()).toBeTruthy();
});

test('Should not act on another endpoint that does not have the deployment', async () => {
  const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  const { updateConfig } = await import('../src/config/index.ts');
  await updateConfig({ user: undefined, token: undefined });
  nock(second)
    .get('/list')
    .reply(200, { containers: [container('other', 'other')] });
  const logsServer = nock(second).get('/logs/site').query(true).reply(200, '');

  await program.parseAsync(['logs', 'site'], { from: 'user' });
  await setTimeout(IO_TIMEOUT);

  expect(logsServer.isDone()).toBeFalsy();
  expect(logLines(consoleSpy)).toContain('Error: not logged in! Please, login and try again.');
});

test('Should ask which endpoint to remove from when several run the deployment', async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  nock('http://localhost:8080')
    .get('/list')
    .reply(200, { containers: [container('web', 'site')] });
  nock(second)
    .get('/list')
    .reply(200, { containers: [container('web', 'site')] });
  const promptSpy = vi.spyOn(inquirer, 'prompt').mockImplementationOnce(async () => ({ endpoint: second }));
  const removeServer = nock(second).post('/remove/site').reply(204);

  await program.parseAsync(['remove', 'site'], { from: 'user' });
  await setTimeout(IO_TIMEOUT);

  expect(promptSpy).toHaveBeenCalledOnce();
  expect(removeServer.isDone()).toBeTruthy();
});

test('Should log out only of the endpoint whose login expired', async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  nock('http://localhost:8080').get('/list').reply(200, { containers: [] });
  nock(second).get('/list').reply(401);

  await program.parseAsync(['list'], { from: 'user' });
  await setTimeout(IO_TIMEOUT);

  const cfg = await getUserConfig();
  expect(cfg.token).toBe('test-token');
  expect(cfg.endpoints).toEqual([{ endpoint: second }]);
});

test('Should prune every endpoint with --all-endpoints', async () => {
  const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
  const currentServer = nock('http://localhost:8080').post('/system/prune').reply(200, { pruned: true, data: [] });
  const secondServer = nock(second).post('/system/prune').reply(200, { pruned: true, data: [] });

  await program.parseAsync(['system', 'prune', '--all-endpoints'], { from: 'user' });
  await setTimeout(IO_TIMEOUT);

  expect(currentServer.isDone()).toBeTruthy();
  expect(secondServer.isDone()).toBeTruthy();
  expect(logLines(consoleSpy).filter((line) => line === 'Data prune successful!')).toHaveLength(2);
});
