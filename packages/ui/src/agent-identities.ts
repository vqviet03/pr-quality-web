import pr_reader from './agent-avatars/pr_reader.svg';
import reviewer from './agent-avatars/reviewer.svg';
import verification_planner from './agent-avatars/verification_planner.svg';
import security_reviewer from './agent-avatars/security_reviewer.svg';
import security_refuter from './agent-avatars/security_refuter.svg';
import fix_proposer from './agent-avatars/fix_proposer.svg';
import solution_checker from './agent-avatars/solution_checker.svg';
import explainer from './agent-avatars/explainer.svg';
import project_mapper from './agent-avatars/project_mapper.svg';
import runbox_env from './agent-avatars/runbox_env.svg';

export const agentIdentities = {
  pr_reader: { name: "PR Reader", image: pr_reader },
  reviewer: { name: "Reviewer", image: reviewer },
  verification_planner: { name: "Verification Planner", image: verification_planner },
  security_reviewer: { name: "Security Reviewer", image: security_reviewer },
  security_refuter: { name: "Security Refuter", image: security_refuter },
  finding_refuter: { name: "Finding Refuter", image: security_refuter },
  fix_proposer: { name: "Fix Proposer", image: fix_proposer },
  visual_inspector: { name: "Visual Inspector", image: verification_planner },
  solution_checker: { name: "Solution Checker", image: solution_checker },
  explainer: { name: "Explainer", image: explainer },
  project_mapper: { name: "Project Mapper", image: project_mapper },
  runbox_env: { name: "Runbox Environment", image: runbox_env },
} as const;

export type AgentRoleId = keyof typeof agentIdentities;
