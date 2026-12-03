import { Option } from 'commander';
import chalk from 'chalk';
import { listDeployments } from 'exoframe-client';
import type { FormattedService } from 'exoframe-client';
import inquirer from 'inquirer';
import type { CliEndpointConfig } from '../types.ts';
import { getConfig, updateConfig } from './index.ts';

// per attempt; got retries a timed-out GET twice, so an unreachable server stalls a command for about 18s
export const ENDPOINT_TIMEOUT = 5_000;

export const endpointOption = () =>
  new Option('-e, --endpoint <endpoint>', 'Exoframe server URL or host to use instead of the current endpoint');

export const allEndpointsOption = () =>
  new Option('--all-endpoints', 'Run on every endpoint you are logged in to').conflicts('endpoint');

const getSavedEndpoints = async (): Promise<CliEndpointConfig[]> => {
  const { endpoint, user, token, endpoints = [] } = await getConfig();
  return [{ endpoint, user, token }, ...endpoints];
};

/**
 * Gets the endpoint a command runs against.
 *
 * @param target - Endpoint URL or host from `--endpoint`; the current endpoint when omitted.
 * @returns Saved endpoint with its login, or the given URL without one when it isn't saved.
 */
export const getEndpoint = async (target?: string): Promise<CliEndpointConfig> => {
  const saved = await getSavedEndpoints();
  if (!target) {
    return saved[0];
  }
  const url = target.replace(/\/$/, '');
  return saved.find(({ endpoint }) => endpoint === url || URL.parse(endpoint)?.host === target) ?? { endpoint: url };
};

/**
 * Gets the endpoints a listing command queries.
 *
 * @param target - Endpoint URL or host from `--endpoint`; every saved endpoint when omitted.
 * @returns Endpoints the user is logged in to.
 */
export const getLoggedInEndpoints = async (target?: string): Promise<CliEndpointConfig[]> => {
  const endpoints = target ? [await getEndpoint(target)] : await getSavedEndpoints();
  return endpoints.filter(({ user }) => user?.username);
};

/**
 * Checks whether the user is logged in to the endpoint, printing an error when not.
 *
 * @param endpoint - Endpoint to check.
 * @returns Whether the endpoint has a logged-in user.
 */
export const isLoggedIn = ({ user }: CliEndpointConfig) => {
  if (!user?.username) {
    console.log(chalk.red('Error: not logged in!'), 'Please, login first!');
    return false;
  }
  return true;
};

/**
 * Removes the saved login of one endpoint.
 *
 * @param endpoint - URL of the endpoint to log out of.
 */
export const logout = async (endpoint: string) => {
  const config = await getConfig();
  if (endpoint === config.endpoint) {
    await updateConfig({ user: undefined, token: undefined });
    return;
  }
  const endpoints = config.endpoints?.map((entry) => (entry.endpoint === endpoint ? { endpoint } : entry));
  await updateConfig({ endpoints });
};

/**
 * Picks the endpoint to act on: the one from `--endpoint`, otherwise the logged-in endpoint where `has` is true,
 * asking when several are. Falls back to the current endpoint when none is, and skips the search when the current
 * endpoint is the only one logged in.
 *
 * @param target - Endpoint URL or host from `--endpoint`.
 * @param has - Whether an endpoint has the thing the command acts on.
 * @returns Endpoint to act on.
 */
export const findEndpoint = async (
  target: string | undefined,
  has: (endpoint: CliEndpointConfig) => Promise<boolean>
): Promise<CliEndpointConfig> => {
  if (target) {
    return getEndpoint(target);
  }
  const current = await getEndpoint();
  const endpoints = await getLoggedInEndpoints();
  if (endpoints.every(({ endpoint }) => endpoint === current.endpoint)) {
    return current;
  }
  const results = await Promise.allSettled(endpoints.map(has));
  const found = endpoints.filter((_, index) => {
    const result = results[index];
    return result.status === 'fulfilled' && result.value;
  });
  if (found.length < 2) {
    return found[0] ?? current;
  }
  const { endpoint } = await inquirer.prompt<{ endpoint: string }>([
    {
      type: 'select',
      name: 'endpoint',
      message: 'Found on several endpoints, choose one:',
      choices: found.map((entry) => entry.endpoint),
    },
  ]);
  return found.find((entry) => entry.endpoint === endpoint) ?? found[0];
};

/**
 * Checks whether the endpoint runs deployments matching the predicate.
 *
 * @param endpoint - Endpoint to list deployments of.
 * @param isMatch - Deployment predicate.
 * @returns Whether any deployment matches.
 */
export const hasDeployment = async (
  { endpoint, token }: CliEndpointConfig,
  isMatch: (deployment: FormattedService) => boolean
) => (await listDeployments({ endpoint, token: token ?? '', timeout: ENDPOINT_TIMEOUT })).some(isMatch);

// mirrors how the server looks up a deployment for logs and removal: by name, domain or project
export const matchesDeploymentId =
  (id: string) =>
  ({ name, domain, project }: FormattedService) =>
    name === id || project === id || (domain !== 'Not set' && domain.includes(id));

/**
 * Requests a listing from every logged-in endpoint at once and prints each result in config order.
 *
 * @param params - `--endpoint` target, the listing request, its printer and the prefix for errors.
 */
export const listFromEndpoints = async <T>({
  target,
  request,
  print,
  errorPrefix,
}: {
  target?: string;
  request: (params: { endpoint: string; token: string; timeout: number }) => Promise<T>;
  print: (result: T, endpoint: string) => void;
  errorPrefix: string;
}) => {
  const endpoints = await getLoggedInEndpoints(target);
  if (!endpoints.length) {
    console.log(chalk.red('Error: not logged in!'), 'Please, login and try again.');
    return;
  }

  const results = await Promise.allSettled(
    endpoints.map(({ endpoint, token }) => request({ endpoint, token: token ?? '', timeout: ENDPOINT_TIMEOUT }))
  );
  for (const [index, { endpoint }] of endpoints.entries()) {
    const result = results[index];
    if (result.status === 'fulfilled') {
      print(result.value, endpoint);
      continue;
    }
    // an expired login logs out of that endpoint only
    if (result.reason instanceof Error && result.reason.message === 'Authorization expired!') {
      await logout(endpoint);
      console.log(chalk.red(`Error: authorization expired for ${endpoint}!`), 'Please, relogin and try again.');
      continue;
    }
    console.log(chalk.red(`${errorPrefix} ${endpoint}:`), String(result.reason));
  }
};
