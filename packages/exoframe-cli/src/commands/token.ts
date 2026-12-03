import { Command } from 'commander';
import { endpointOption } from '../config/endpoints.ts';
import { tokenAddHandler } from '../handlers/token/add.ts';
import { tokenListHandler } from '../handlers/token/list.ts';
import { tokenRemoveHandler } from '../handlers/token/remove.ts';

export const createTokenCmd = () => {
  const tokenCmd = new Command('token').description('manage deployment tokens');

  tokenCmd
    .command('list')
    .alias('ls')
    .description('List active deployment tokens on all endpoints')
    .addOption(endpointOption())
    .action(tokenListHandler);

  tokenCmd
    .command('add')
    .description('Generate new deployment token')
    .argument('[name]', 'Name of the template to install')
    .addOption(endpointOption())
    .action(tokenAddHandler);

  tokenCmd
    .command('remove')
    .alias('rm')
    .description('Remove existing deployment token')
    .argument('[name]', 'Name of the template to remove')
    .addOption(endpointOption())
    .action(tokenRemoveHandler);

  return tokenCmd;
};
