import type { VcsRef } from "@t3tools/contracts";
import { refSearchMatches } from "@t3tools/shared/git";

export interface BaseRefChoice {
  readonly id: string;
  readonly label: string;
  readonly local: VcsRef | null;
  readonly remote: VcsRef | null;
}

function remoteBranchName(ref: VcsRef): string {
  if (ref.remoteName && ref.name.startsWith(`${ref.remoteName}/`)) {
    return ref.name.slice(ref.remoteName.length + 1);
  }
  return ref.name;
}

export function buildBaseRefChoices(
  localRefs: ReadonlyArray<VcsRef>,
  remoteRefs: ReadonlyArray<VcsRef>,
): ReadonlyArray<BaseRefChoice> {
  const remotesByBranchName = new Map<string, Array<VcsRef>>();
  for (const remote of remoteRefs) {
    const branchName = remoteBranchName(remote);
    const remotes = remotesByBranchName.get(branchName);
    if (remotes) remotes.push(remote);
    else remotesByBranchName.set(branchName, [remote]);
  }

  const pairedRemoteRefs = new Set<VcsRef>();
  const pairedChoices = localRefs.map((local) => {
    const matches = (remotesByBranchName.get(local.name) ?? []).filter(
      (remote) => !pairedRemoteRefs.has(remote),
    );
    const remote =
      matches.find((candidate) => candidate.remoteName === "origin") ?? matches[0] ?? null;
    if (remote) pairedRemoteRefs.add(remote);
    return {
      id: `local:${local.name}`,
      label: local.name,
      local,
      remote,
    };
  });

  const remoteOnlyChoices = remoteRefs
    .filter((remote) => !pairedRemoteRefs.has(remote))
    .map((remote) => ({
      id: `remote:${remote.name}`,
      label: remote.name,
      local: null,
      remote,
    }));

  return [...pairedChoices, ...remoteOnlyChoices];
}

export function filterBaseRefChoices(
  choices: ReadonlyArray<BaseRefChoice>,
  query: string,
): ReadonlyArray<BaseRefChoice> {
  const normalizedQuery = query.trim();
  if (normalizedQuery.length === 0) return choices;
  return choices.filter(
    (choice) =>
      refSearchMatches(choice.label, normalizedQuery) ||
      (choice.local !== null && refSearchMatches(choice.local.name, normalizedQuery)) ||
      (choice.remote !== null && refSearchMatches(choice.remote.name, normalizedQuery)),
  );
}

export const MAIN_BRANCH = "main";

export function resolveMainRef(refs: readonly VcsRef[]): string | null {
  if (refs.some((ref) => !ref.isRemote && ref.name === MAIN_BRANCH)) return MAIN_BRANCH;
  const candidates = refs.filter((ref) => ref.isRemote && remoteBranchName(ref) === MAIN_BRANCH);
  return (
    candidates.find((ref) => ref.remoteName === "origin")?.name ??
    candidates.find((ref) => ref.isDefault)?.name ??
    (candidates.length === 1 ? candidates[0]!.name : null)
  );
}
