import { Command } from 'commander';
import { endpointOption } from '../config/endpoints.ts';
import { templateAddHandler } from '../handlers/template/add.ts';
import { templateListHandler } from '../handlers/template/list.ts';
import { templateRemoveHandler } from '../handlers/template/remove.ts';

export const createTemplateCmd = () => {
  const templateCmd = new Command('template').description('manage deployment templates');

  templateCmd
    .command('list')
    .alias('ls')
    .description('List installed deployment templates on all endpoints')
    .addOption(endpointOption())
    .action(templateListHandler);

  templateCmd
    .command('add')
    .description('Install new deployment template')
    .argument('[name]', 'Name of the template to install')
    .option('-v, --verbose', 'Verbose mode; will output more information')
    .addOption(endpointOption())
    .action(templateAddHandler);

  templateCmd
    .command('remove')
    .alias('rm')
    .description('Remove deployment template')
    .argument('[name]', 'Name of the template to remove')
    .option('-v, --verbose', 'Verbose mode; will output more information')
    .addOption(endpointOption())
    .action(templateRemoveHandler);

  return templateCmd;
};
