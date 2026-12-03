import chalk from 'chalk';
import { listSecrets } from 'exoframe-client';
import { listFromEndpoints } from '../../config/endpoints.ts';
import type { EndpointOptions } from '../../types.ts';

export const listSecretsHandler = ({ endpoint }: EndpointOptions = {}) =>
  listFromEndpoints({
    target: endpoint,
    request: listSecrets,
    errorPrefix: 'Error getting deployment secrets from',
    print: (secrets, endpoint) => {
      console.log(chalk.bold(`Listing deployment secrets for:`), endpoint);
      console.log(chalk.bold('Got saved secrets:'));
      console.log('');
      secrets.forEach((secret) =>
        console.log(
          `  > ${chalk.green(`@${secret.name}`)} ${chalk.gray(`[${new Date(secret.meta?.created ?? '').toLocaleString()}]`)}`
        )
      );
      if (!secrets.length) {
        console.log('  > No deployment secrets available!');
      }
    },
  });
