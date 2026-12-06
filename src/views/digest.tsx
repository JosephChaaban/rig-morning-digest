import type { DigestRow, Night } from '../digest/types.js';

// Missing data renders as "—", never as an empty cell (styleguide).
const orDash = (v: string | null) => v || '—';

function Row({ row }: { row: DigestRow }) {
  return (
    <tr>
      <td>{orDash(row.job)}</td>
      <td>{orDash(row.owner)}</td>
      <td>{row.runs}</td>
      <td class={row.retries >= 3 ? 'warn' : undefined}>{row.retries}</td>
      <td class={row.lastStatus === 'fail' ? 'warn' : undefined}>{row.lastStatus}</td>
      <td>{orDash(row.lastError)}</td>
      {/* Times as the log wrote them, offset included: never converted to UTC. */}
      <td>{orDash(row.firstAt)}</td>
      <td>{orDash(row.lastAt)}</td>
    </tr>
  );
}

// One table, rows in the order readNight gives them (sorted by job).
export function Digest({ night }: { night: Night }) {
  return (
    <>
      <h1>digest · {night.night}</h1>
      {night.badLines > 0 && (
        <p class="warn">
          {night.badLines} {night.badLines === 1 ? 'line' : 'lines'} in the log did not parse
        </p>
      )}
      {night.rows.length === 0 ? (
        <p class="mute">nothing ran</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>job</th>
              <th>owner</th>
              <th>runs</th>
              <th>retries</th>
              <th>last status</th>
              <th>last error</th>
              <th>first</th>
              <th>last</th>
            </tr>
          </thead>
          <tbody>
            {night.rows.map((row) => (
              <Row row={row} />
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

export function NoNight({ night }: { night: string }) {
  return (
    <>
      <h1>digest · {night}</h1>
      <p class="mute">no run log for this night</p>
    </>
  );
}
