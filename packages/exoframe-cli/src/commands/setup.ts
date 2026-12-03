import { Command } from 'commander';
import { endpointOption } from '../config/endpoints.ts';
import { setupHandler } from '../handlers/setup.ts';

export const createSetupCmd = () => {
  const setupCmd = new Command('setup');

  setupCmd
    .description('setup new deployment using recipe')
    .argument('[recipe]', 'Name of the recipe to setup')
    .option('-v, --verbose', 'Verbose mode; will output more information')
    .addOption(endpointOption())
    .action(setupHandler);

  return setupCmd;
};
