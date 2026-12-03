import chalk from 'chalk';
import { listTokens } from 'exoframe-client';
import { listFromEndpoints } from '../../config/endpoints.ts';
import type { EndpointOptions } from '../../types.ts';

type LegacyToken = {
  name: string;
  meta?: {
    created: string;
  };
  tokenName?: string;
};

export const tokenListHandler = ({ endpoint }: EndpointOptions = {}) =>
  listFromEndpoints({
    target: endpoint,
    request: listTokens,
    errorPrefix: 'Error listing deployment tokens from',
    print: (tokens: LegacyToken[], endpoint) => {
      console.log(chalk.bold(`Listing deployment tokens for:`), endpoint);
      console.log(chalk.bold('Got generated tokens:'));
      console.log('');
      tokens.map((t) =>
        console.log(
          `  > ${chalk.green(t.tokenName ?? t.name)} ${chalk.gray(`[${new Date(t.meta?.created ?? '').toLocaleString()}]`)}`
        )
      );
      if (!tokens.length) {
        console.log('  > No deployment tokens available!');
      }
    },
  });
