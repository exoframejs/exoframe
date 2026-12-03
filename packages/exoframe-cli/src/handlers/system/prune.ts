import chalk from 'chalk';
import { pruneSystem } from 'exoframe-client';
import prettyBytes from 'pretty-bytes';
import { getEndpoint, getLoggedInEndpoints, isLoggedIn, logout } from '../../config/endpoints.ts';
import type { CliEndpointConfig, MultiEndpointOptions } from '../../types.ts';

export const systemPruneHandler = async ({ endpoint: endpointTarget, allEndpoints }: MultiEndpointOptions = {}) => {
  const endpoints = allEndpoints ? await getLoggedInEndpoints() : [await getEndpoint(endpointTarget)];
  if (!endpoints[0] || !isLoggedIn(endpoints[0])) {
    console.log(chalk.red('Error: not logged in!'), 'Please, login and try again.');
    return;
  }

  for (const entry of endpoints) {
    await pruneEndpoint(entry);
  }
};

const pruneEndpoint = async ({ endpoint, token }: CliEndpointConfig) => {
  const authToken = token ?? '';

  console.log(chalk.bold(`Prunning docker system on:`), endpoint);

  try {
    const { prunedBytes } = await pruneSystem({ endpoint, token: authToken });
    console.log(chalk.bold('Data prune successful!'));
    console.log('');
    console.log(chalk.bold('Reclaimed:'), prettyBytes(prunedBytes));
  } catch (e) {
    // if authorization is expired/broken/etc
    if (e.message === 'Authorization expired!') {
      await logout(endpoint);
      console.log(chalk.red('Error: authorization expired!'), 'Please, relogin and try again.');
      return;
    }

    console.log(chalk.red('Error executing prune command:'), e.toString());
  }
};
