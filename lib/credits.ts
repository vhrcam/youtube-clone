export function creditLine({ channel, collaborators = [] }: { channel: { name: string }; collaborators?: { name: string }[] }) {
  if (!collaborators.length) return channel.name;
  return `${channel.name} and ${collaborators.length === 1 ? collaborators[0].name : `${collaborators.length} more`}`;
}
