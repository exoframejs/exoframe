import { readFile, rm, stat, writeFile } from 'fs/promises';
import got from 'got';
import _ from 'highland';
import multimatch from 'multimatch';
import path from 'path';
import { serializeError } from 'serialize-error';
import tar from 'tar-fs';
import { checkToken } from './auth.ts';
import { buildLocally, projectFromConfig } from './buildLocally.ts';
import { EXOFRAME_CONFIG_SCHEMA_URL } from './config.ts';
import type {
  Config,
  DeployParams,
  DeployResponseData,
  DeployResult,
  LogEntry,
  LogFn,
  StreamToResponseParams,
  TarMapHeaders,
} from './types.ts';
import { formatServices } from './utils/formatServices.ts';

const defaultIgnores = ['.git', 'node_modules', '.exoframeignore'];

type ResponseError = Error & {
  response?: DeployResponseData | { error: string } | { statusCode?: number };
};

const folderToWorkdir = (folder?: string): string => {
  const cwd = process.cwd();
  if (!folder) {
    return cwd;
  }

  if (path.isAbsolute(folder)) {
    return folder;
  }

  return path.join(cwd, folder);
};

/**
 * Gets the name of the project a deployment from this folder belongs to on the server.
 *
 * @param params - Project folder, config file name and the username the server deploys as.
 * @returns Project name, the one `update` replaces.
 */
export const getProjectName = async ({
  folder,
  configFile = 'exoframe.json',
  username,
}: {
  folder?: string;
  configFile?: string;
  username: string;
}): Promise<string> => {
  const workdir = folderToWorkdir(folder);
  // deploy creates a config named after the folder when there is none, so use the same name
  const config: Config = await readFile(path.join(workdir, configFile), 'utf-8').then(JSON.parse, () => ({
    name: path.basename(workdir),
  }));
  return projectFromConfig({ username, config });
};

const streamToResponse = async ({
  tarStream,
  remoteUrl,
  options,
  verbose = 0,
  log = () => {},
}: StreamToResponseParams): Promise<DeployResponseData | undefined> => {
  let error: ResponseError | undefined;
  let result: DeployResponseData | undefined;
  const requestOptions = options as { headers?: Record<string, string> } | undefined;

  return new Promise((resolve, reject) => {
    const stream = _(tarStream.pipe(got.stream.post(remoteUrl, requestOptions)))
      .split()
      .filter((line: string) => Boolean(line?.length));

    stream.on('data', (value: string) => {
      const serialized = value.toString();
      try {
        const data = JSON.parse(serialized) as DeployResponseData;
        if (data.level === 'info') {
          if (verbose) {
            log('[info]', data.message);
          }
          if (data.deployments) {
            result = data;
          }
        }
        if (data.level === 'verbose' && verbose > 1) {
          log('[verbose]', data.message);
        }
        if (data.level === 'error') {
          if (verbose) {
            log('[error]', data.message);
          }
          if (verbose > 1) {
            log(JSON.stringify(data, null, 2));
          }
          const requestError: ResponseError = new Error(data.message);
          requestError.response = data;
          error = requestError;
        }
      } catch {
        const parseError: ResponseError = new Error('Error parsing output!');
        parseError.response = { error: serialized };
        error = parseError;
        if (verbose) {
          log('[error]', 'Error parsing line:', serialized);
        }
      }
    });

    stream.on('end', () => {
      if (error !== undefined) {
        reject(error);
        return;
      }
      resolve(result);
    });

    stream.on('error', (streamError: Error) => {
      error = streamError as ResponseError;
    });
  });
};

export const deploy = async ({
  folder,
  endpoint,
  token,
  update,
  configFile = 'exoframe.json',
  verbose = 0,
  buildLocal,
  platform,
}: DeployParams): Promise<DeployResult> => {
  const loglist: LogEntry[] = [];
  const log: LogFn = (...args) => {
    if (verbose > 1) console.log(...args);
    loglist.push(args);
  };

  if (!token) {
    throw new Error('No deployment token provided!');
  }

  const workdir = folderToWorkdir(folder);
  const folderName = path.basename(workdir);
  const remoteUrl = `${endpoint}/${update ? 'update' : 'deploy'}`;

  await stat(workdir);

  const configPath = path.join(workdir, configFile);
  try {
    await stat(configPath);
  } catch {
    const defaultConfig = JSON.stringify({ $schema: EXOFRAME_CONFIG_SCHEMA_URL, name: folderName });
    await writeFile(configPath, defaultConfig, 'utf-8');
    if (verbose) {
      log('Create new default config:', defaultConfig);
    }
  }

  let config: Config;
  try {
    config = JSON.parse(await readFile(configPath, 'utf-8')) as Config;
  } catch (error) {
    throw new Error(`Your exoframe.json is not valid: ${JSON.stringify(serializeError(error), null, 2)}`);
  }

  if (!config.name || !config.name.length) {
    throw new Error('Project should have a valid name in config!');
  }

  const ignorePath = path.join(workdir, '.exoframeignore');
  let ignores = [...defaultIgnores];
  try {
    ignores = (await readFile(ignorePath, 'utf-8'))
      .split('\n')
      .filter((line) => line.length > 0)
      .concat('.exoframeignore');
  } catch {
    if (verbose) {
      log('\nNo .exoframeignore file found, using default ignores');
    }
  }

  if (configFile !== 'exoframe.json') {
    ignores.push('exoframe.json');
  }

  const packOptions = {
    ignore: (name: string) => multimatch([path.relative(workdir, name)], ignores).length !== 0,
    map: (headers: TarMapHeaders) => {
      if (headers.name === configFile) {
        return { ...headers, name: 'exoframe.json' };
      }
      return headers;
    },
  };
  if (verbose) {
    log('\nIgnoring following paths:', ignores);
  }

  // build image on this machine and ship it instead of the sources if requested
  let tarStream: NodeJS.ReadableStream;
  let buildFolder: string | undefined;
  if (buildLocal ?? config.build?.local) {
    // the token is the only trustworthy source of the username the server deploys as, and asking
    // for it also fails a revoked token in a second rather than after a long build
    const { username } = await checkToken({ endpoint, token });
    const build = await buildLocally({
      workdir,
      config,
      username,
      platform: platform ?? config.build?.platform,
      contextStream: tar.pack(workdir, packOptions),
      log,
    });
    buildFolder = build.folder;
    tarStream = tar.pack(buildFolder);
  } else {
    tarStream = tar.pack(workdir, packOptions);
  }

  const options = { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream' } };
  let response: DeployResponseData | undefined;
  try {
    response = await streamToResponse({ tarStream, remoteUrl, options, verbose, log });
  } finally {
    if (buildFolder) {
      await rm(buildFolder, { recursive: true, force: true });
    }
  }

  if (!response?.deployments?.length) {
    const error = new Error('Something went wrong!');
    Object.assign(error, { response });
    throw error;
  }

  if (verbose > 2) {
    log('Server response:', JSON.stringify(response, null, 2), '\n');
  }
  return { formattedServices: formatServices(response.deployments), log: loglist };
};
