import { Command } from 'commander';
import { endpointOption } from '../config/endpoints.ts';
import { removeHandler } from '../handlers/remove.ts';

export const createRemoveCmd = () => {
  const removeCmd = new Command('remove');

  removeCmd
    .alias('rm')
    .description('remove active deployment')
    .argument('<id>', 'deployment id')
    .option('-t, --token [token]', 'Deployment token to be used for authentication')
    .addOption(endpointOption())
    .action(removeHandler);

  return removeCmd;
};
