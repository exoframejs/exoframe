import chalk from 'chalk';
import { listDeployments } from 'exoframe-client';
import { listFromEndpoints } from '../config/endpoints.ts';
import type { ListHandlerOptions } from '../types.ts';
import { renderDeployments } from '../util/renderDeployments.ts';

export const listHandler = ({ endpoint, details }: ListHandlerOptions = {}) =>
  listFromEndpoints({
    target: endpoint,
    request: listDeployments,
    errorPrefix: 'Error while getting list from',
    print: (containers, endpoint) => {
      if (containers.length === 0) {
        console.log(chalk.green(`No deployments found on ${endpoint}!`));
        return;
      }

      console.log(chalk.green(`${containers.length} deployments found on ${endpoint}:\n`));
      console.log(`> ${chalk.blue.bold.underline('Normal')} deployments:\n`);
      renderDeployments(containers, { details });
    },
  });
