import { run } from "../../lib/db";

// Videos whose owners claim uploads that use them: [video, what happens to the upload].
const REFERENCES = [
  ["XqyxR95qa8j", "monetize"],
  ["WtpBIig6TDN", "monetize"],
  ["atdeUkUFRCQ", "monetize"],
  ["yOR-RiukC3Y", "monetize"],
  ["5RhGQJBL_DY", "block"],
];

export async function seedReferences() {
  for (const [id, policy] of REFERENCES) await run("update videos set match_policy = ? where id = ?", [policy, id]);
  console.log(`claim references: ${REFERENCES.length}`);
}
