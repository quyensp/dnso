import { people } from './people'
import { projects } from './projects'
import { units } from './units'

export const personById = new Map(people.map((p) => [p.id, p]))
export const unitById = new Map(units.map((u) => [u.id, u]))
export const projectById = new Map(projects.map((p) => [p.id, p]))

export const personName = (id?: string): string => (id ? (personById.get(id)?.name ?? id) : '—')
export const unitNameOfPerson = (id?: string): string =>
  id ? (unitById.get(personById.get(id)?.unitId ?? '')?.name ?? '') : ''
