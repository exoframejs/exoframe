import { Command } from 'commander';
import { allEndpointsOption, endpointOption } from '../config/endpoints.ts';
import { updateHandler } from '../handlers/update.ts';

export const createUpdateCmd = () => {
  const tokenCmd = new Command('update')
    .description('check for updates or update given target')
    .argument('[target]', 'Target for update (all, server, traefik)')
    .addOption(endpointOption())
    .addOption(allEndpointsOption())
    .action(updateHandler);

  return tokenCmd;
};
