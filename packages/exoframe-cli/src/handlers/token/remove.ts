import chalk from 'chalk';
import { listTokens, removeToken } from 'exoframe-client';
import inquirer from 'inquirer';
import ora from 'ora';
import { getEndpoint, isLoggedIn, logout } from '../../config/endpoints.ts';
import type { CliPromptQuestion, EndpointOptions } from '../../types.ts';

type LegacyToken = {
  name: string;
  tokenName?: string;
};

export const tokenRemoveHandler = async (
  name: string | undefined,
  { endpoint: endpointTarget }: EndpointOptions = {}
) => {
  const target = await getEndpoint(endpointTarget);
  if (!isLoggedIn(target)) {
    console.log(chalk.red('Error: not logged in!'), 'Please, login and try again.');
    return;
  }

  const { endpoint, token } = target;
  const authToken = token ?? '';

  console.log(chalk.bold(`Removing deployment token for:`), endpoint);

  // show loader
  const spinner = ora('Removing deployment token...'); // .start();

  try {
    // list tokens to chose from if not given via param
    let tokenName = name;
    if (!tokenName?.length) {
      const tokens = (await listTokens({ endpoint, token: authToken })) as LegacyToken[];
      const prompts: CliPromptQuestion[] = [
        {
          type: 'select',
          name: 'tokenName',
          message: 'Choose token to remove:',
          choices: tokens.map((entry) => entry.tokenName ?? entry.name),
        },
      ];
      ({ tokenName } = await inquirer.prompt<{ tokenName: string }>(prompts));
    }

    // show loading indicator
    spinner.start();

    // send remove request
    await removeToken({ name: tokenName, endpoint, token: authToken });

    // handle result
    spinner.succeed('Token successfully removed!');
  } catch (e) {
    spinner.fail('Token removal failed!');

    // if authorization is expired/broken/etc
    if (e instanceof Error && e.message === 'Authorization expired!') {
      await logout(endpoint);
      console.log(chalk.red('Error: authorization expired!'), 'Please, relogin and try again.');
      return;
    }

    console.log(chalk.red('Error removing deployment token:'), e instanceof Error ? e.toString() : String(e));
  }
};
