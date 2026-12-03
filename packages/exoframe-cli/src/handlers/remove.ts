import chalk from 'chalk';
import { removeDeployment } from 'exoframe-client';
import {
  findEndpoint,
  getEndpoint,
  hasDeployment,
  isLoggedIn,
  logout,
  matchesDeploymentId,
} from '../config/endpoints.ts';
import type { RemoveHandlerOptions } from '../types.ts';

export const removeHandler = async (
  id: string,
  { token: deployToken, endpoint: endpointTarget }: RemoveHandlerOptions = {}
) => {
  // a deployment token only works on its own server, so don't search other endpoints with it
  const target = deployToken
    ? await getEndpoint(endpointTarget)
    : await findEndpoint(endpointTarget, (entry) => hasDeployment(entry, matchesDeploymentId(id)));
  if (!deployToken && !isLoggedIn(target)) {
    console.log(chalk.red('Error!'), '\nYou need to sign in first or supply a authentication token.');
    return;
  }

  const { endpoint } = target;
  console.log(chalk.bold('Removing deployment:'), id, chalk.bold('from:'), endpoint);

  // get auth token
  let authToken = target.token ?? '';
  if (deployToken) {
    authToken = deployToken;
    console.log('\nRemoving using given token..');
  }

  try {
    const removed = await removeDeployment({ id, endpoint, token: authToken });
    if (removed) {
      console.log(chalk.green('Deployment removed!'));
    } else {
      console.log(chalk.red('Error!'), 'Could not remove the deployment.');
    }
  } catch (e) {
    // if authorization is expired/broken/etc
    if (e instanceof Error && e.message === 'Authorization expired!') {
      await logout(endpoint);
      console.log(chalk.red('Error: authorization expired!'), 'Please, relogin and try again.');
      return;
    }

    // if container was not found
    if (e instanceof Error && e.message === 'Container or function was not found!') {
      console.log(
        chalk.red('Error: container or function was not found!'),
        'Please, check deployment ID and try again.'
      );
      return;
    }

    console.log(chalk.red('Error removing project:'), e instanceof Error ? e.toString() : String(e));
  }
};
