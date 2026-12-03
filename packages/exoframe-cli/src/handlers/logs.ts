import chalk from 'chalk';
import { getLogs } from 'exoframe-client';
import { findEndpoint, hasDeployment, isLoggedIn, logout, matchesDeploymentId } from '../config/endpoints.ts';
import type { EndpointOptions } from '../types.ts';

interface LogsHandlerOptions extends EndpointOptions {
  follow?: boolean;
  tail?: string;
  since?: string;
  until?: string;
}

export const logsHandler = async (
  id: string,
  { follow = false, tail, since, until, endpoint: endpointTarget }: LogsHandlerOptions = {}
) => {
  const target = await findEndpoint(endpointTarget, (entry) => hasDeployment(entry, matchesDeploymentId(id)));
  if (!isLoggedIn(target)) {
    console.log(chalk.red('Error: not logged in!'), 'Please, login and try again.');
    return;
  }

  const { endpoint, token } = target;
  console.log(chalk.bold('Getting logs for deployment:'), id, chalk.bold('from:'), endpoint, '\n');

  const authToken = token ?? '';

  // services request url
  const logsEmitter = await getLogs({ id, follow, tail, since, until, endpoint, token: authToken });
  logsEmitter.on('error', async (e) => {
    // if authorization is expired/broken/etc
    if (e.message === 'Authorization expired!') {
      await logout(endpoint);
      console.log(chalk.red('Error: authorization expired!'), 'Please, relogin and try again.');
      return;
    }

    // if container was not found
    if (e.message === 'Container was not found!') {
      console.log(chalk.red('Error: container was not found!'), 'Please, check deployment ID and try again.');
      return;
    }

    console.log(chalk.red('Error while getting logs:'), e.toString());
  });
  logsEmitter.on('data', ({ date, msg }) => {
    console.log(`${chalk.gray(`${date}`)} ${msg}`);
  });
  logsEmitter.on('end', () => {
    console.log(chalk.gray(`\nEnd of log for ${id}`));
  });
};
