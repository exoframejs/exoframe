import Table from 'cli-table3';
import { tableBorder, tableStyle } from '../config/table.ts';

export const renderDeployments = (deployments, { details = false } = {}) => {
  // create table
  const resultTable = new Table({
    head: details ? ['ID', 'Deployment Name', 'URL', 'Hostname', 'Type'] : ['Deployment Name', 'URL', 'Hostname'],
    chars: tableBorder,
    style: tableStyle,
  });

  // process deployments
  deployments.forEach(({ name, deploymentName, domain, host, type }) => {
    resultTable.push(details ? [name, deploymentName, domain, host, type] : [deploymentName, domain, host]);
  });

  // draw table
  console.log(resultTable.toString());
};
