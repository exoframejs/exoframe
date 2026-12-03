import { Command } from 'commander';
import { allEndpointsOption, endpointOption } from '../config/endpoints.ts';
import { systemPruneHandler } from '../handlers/system/prune.ts';

export const createSystemCmd = () => {
  const systemCmd = new Command('system').description('execute system commands');

  systemCmd
    .command('prune')
    .description('Remove unused data from docker (docker system prune)')
    .addOption(endpointOption())
    .addOption(allEndpointsOption())
    .action(systemPruneHandler);

  return systemCmd;
};
