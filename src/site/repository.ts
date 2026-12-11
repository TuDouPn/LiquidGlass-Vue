import { repository } from '../../package.json'

export const repositoryUrl = repository.url.replace(/^git\+/, '').replace(/\.git$/, '')
