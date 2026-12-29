import data from './profile.json'

export type ProjectIcon = 'network' | 'shop' | 'globe' | 'neural' | 'crystal'

export interface Job {
  company: string
  role: string
  period: string
  tech: string[]
  bullets: string[]
}
export interface School {
  school: string
  degree: string
  detail?: string
  period: string
}
export interface Project {
  name: string
  icon: string
  summary: string
  tech: string[]
  highlight?: string
  repo: string
  live?: string
  paper?: string
}
export interface Profile {
  name: string
  role: string
  tagline: string
  links: { github: string; linkedin: string; email: string; website?: string }
  resume: { file: string; downloadName: string }
  experience: Job[]
  education: School[]
  projects: Project[]
  skills: Record<string, string[]>
}

export const profile: Profile = data

/** The arcade has room for four pedestals. */
export const projects = profile.projects.slice(0, 4)
/** The tower has room for four cards, newest at the top. */
export const jobs = profile.experience.slice(0, 4)

export const resumeUrl = `${import.meta.env.BASE_URL}${profile.resume.file}`

export function openLink(kind: 'github' | 'linkedin' | 'email') {
  if (kind === 'email') window.location.href = `mailto:${profile.links.email}`
  else window.open(profile.links[kind], '_blank', 'noopener,noreferrer')
}
