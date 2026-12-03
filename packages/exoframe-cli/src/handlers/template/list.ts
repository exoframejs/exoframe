import chalk from 'chalk';
import Table from 'cli-table3';
import { listTemplates } from 'exoframe-client';
import { listFromEndpoints } from '../../config/endpoints.ts';
import { tableBorder, tableStyle } from '../../config/table.ts';
import type { EndpointOptions } from '../../types.ts';

export const templateListHandler = ({ endpoint }: EndpointOptions = {}) =>
  listFromEndpoints({
    target: endpoint,
    request: listTemplates,
    errorPrefix: 'Error listing deployment templates from',
    print: (templates, endpoint) => {
      console.log(chalk.bold(`Listing deployment templates for:`), endpoint);
      if (Object.keys(templates).length === 0) {
        console.log(chalk.green(`No templates found on ${endpoint}!`));
        return;
      }

      console.log(chalk.green(`${Object.keys(templates).length} templates found on ${endpoint}:\n`));
      const resultTable = new Table({
        head: ['Template', 'Version'],
        chars: tableBorder,
        style: tableStyle,
      });
      Object.keys(templates).forEach((name) => resultTable.push([name, templates[name]]));
      console.log(resultTable.toString());
    },
  });
