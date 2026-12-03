import chalk from 'chalk';
import { checkUpdates, executeUpdate } from 'exoframe-client';
import inquirer from 'inquirer';
import ora from 'ora';
import { getEndpoint, getLoggedInEndpoints, isLoggedIn, logout } from '../config/endpoints.ts';
import type { CliEndpointConfig, CliPromptQuestion, MultiEndpointOptions } from '../types.ts';

type UpdateTarget = 'server' | 'traefik' | 'all';

export const updateHandler = async (
  target?: UpdateTarget,
  { endpoint: endpointTarget, allEndpoints }: MultiEndpointOptions = {}
) => {
  const endpoints = allEndpoints ? await getLoggedInEndpoints() : [await getEndpoint(endpointTarget)];
  if (!endpoints[0] || !isLoggedIn(endpoints[0])) {
    console.log(chalk.red('Error: not logged in!'), 'Please, login and try again.');
    return;
  }

  for (const entry of endpoints) {
    await updateEndpoint(entry, target);
  }
};

const updateEndpoint = async ({ endpoint, token }: CliEndpointConfig, target?: UpdateTarget) => {
  const authToken = token ?? '';

  // show loader
  const spinner = ora(`Checking for updates on ${endpoint}...`).start();

  try {
    const updates = await checkUpdates({ endpoint, token: authToken });

    if (updates.serverUpdate || updates.traefikUpdate) {
      spinner.warn('Updates available!');
    } else {
      spinner.succeed('You are up to date!');
      return;
    }

    console.log();
    console.log(chalk.bold('Exoframe Server:'));
    console.log(`  current: ${updates.server}`);
    console.log(`  latest: ${updates.latestServer}`);
    console.log();
    console.log(chalk.bold('Traefik:'));
    console.log(`  current: ${updates.traefik}`);
    console.log(`  latest: ${updates.latestTraefik}`);
    console.log();

    // get values from target arg if passed
    let upServer = target === 'server' || target === 'all';
    let upTraefik = target === 'traefik' || target === 'all';

    // if target not passed - ask interactively
    if (!target) {
      const prompts: CliPromptQuestion[] = [];
      if (updates.serverUpdate) {
        prompts.push({
          type: 'confirm',
          name: 'upServer',
          message: 'Update server now?',
          default: true,
        });
      }
      if (updates.traefikUpdate) {
        prompts.push({
          type: 'confirm',
          name: 'upTraefik',
          message: 'Update Traefik now?',
          default: true,
        });
      }
      ({ upServer = false, upTraefik = false } = await inquirer.prompt<{ upServer?: boolean; upTraefik?: boolean }>(
        prompts
      ));
    }

    // if user doesn't want update - just exit
    if (!upServer && !upTraefik) {
      console.log('Nothing selected for update, exiting...');
      return;
    }

    // define target based on user input
    if (upServer && upTraefik) {
      console.log(chalk.bold(`Updating all services...`));
      await executeUpdate({ target: 'traefik', endpoint, token: authToken });
      await executeUpdate({ target: 'server', endpoint, token: authToken });
      console.log(chalk.green(`All services updated!`));
      return;
    }

    // update server
    if (upServer) {
      console.log(chalk.bold(`Updating exoframe server...`));
      await executeUpdate({ target: 'server', endpoint, token: authToken });
      console.log(chalk.green(`Exoframe server updated!`));
      return;
    }

    // update traefik
    if (upTraefik) {
      console.log(chalk.bold(`Updating traefik...`));
      await executeUpdate({ target: 'traefik', endpoint, token: authToken });
      console.log(chalk.green(`Traefik updated!`));
    }
  } catch (e) {
    spinner.fail('Update failed!');
    // if authorization is expired/broken/etc
    if (e instanceof Error && e.message === 'Authorization expired!') {
      await logout(endpoint);
      console.log(chalk.red('Error: authorization expired!'), 'Please, relogin and try again.');
      return;
    }

    console.log(chalk.red('Error executing deployment recipe:'), e instanceof Error ? e.toString() : String(e));
  }
};
