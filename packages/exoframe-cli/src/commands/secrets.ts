import { Command } from 'commander';
import { endpointOption } from '../config/endpoints.ts';
import { addSecretHandler } from '../handlers/secrets/add.ts';
import { getSecretHandler } from '../handlers/secrets/get.ts';
import { listSecretsHandler } from '../handlers/secrets/list.ts';
import { removeSecretHandler } from '../handlers/secrets/remove.ts';

export const createSecretsCmd = () => {
  const secretsCmd = new Command('secret');

  secretsCmd
    .command('add')
    .description('add new deployment secret')
    .option('-n, --name [name]', 'Name for new secret')
    .option('-v, --value [value]', 'Value for new secret')
    .addOption(endpointOption())
    .action(addSecretHandler);

  secretsCmd
    .command('list')
    .alias('ls')
    .description('list existing deployment secrets on all endpoints')
    .addOption(endpointOption())
    .action(listSecretsHandler);

  secretsCmd
    .command('get')
    .description('get existing deployment secret value')
    .argument('[name]', 'Name of secret to get')
    .option('-y, --yes', 'Skip display confirmation')
    .addOption(endpointOption())
    .action(getSecretHandler);

  secretsCmd
    .command('remove')
    .alias('rm')
    .description('remove existing deployment secret')
    .argument('[name]', 'Name of secret to get')
    .addOption(endpointOption())
    .action(removeSecretHandler);

  return secretsCmd;
};
