import { Command } from 'commander';
import { endpointOption } from '../config/endpoints.ts';
import { listHandler } from '../handlers/list.ts';

export const createListCmd = () => {
  const listCmd = new Command('list');

  listCmd
    .description('list active deployments on all endpoints')
    .alias('ls')
    .addOption(endpointOption())
    .option('--details', 'Show deployment IDs and types')
    .action(listHandler);

  return listCmd;
};
