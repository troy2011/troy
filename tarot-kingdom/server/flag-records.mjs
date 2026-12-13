import { LEGACY_ROLE_RECORD } from '../public/js/kingdomTable/roleRecordKey.js';
import { roleFlags, secretRoleFlags } from '../public/js/kingdomTable/roleFlags.js';
const keys = new Set([...roleFlags, ...secretRoleFlags].map(f=>f.id));

// The result log stores room codes but not modes. The started room has an immutable
// seat list: real identities remain in their seats even during CPU timeout takeover.
// Group appearances before querying room state to avoid parsing the board per play.
export async function flagMatchRecords(db,userId,roomCode=null) {
  const {results} = await db.prepare(`
    WITH records AS MATERIALIZED (
      SELECT code,role_key,COUNT(*) AS n FROM played_roles WHERE user_id=?1 GROUP BY code,role_key
    ), seat_counts AS MATERIALIZED (
      SELECT r.code, COUNT(*) AS seats,
        SUM(CASE WHEN json_type(m.value,'$.id')='text' AND length(json_extract(m.value,'$.id'))>0 THEN 1 ELSE 0 END) AS humans,
        SUM(CASE WHEN json_type(m.value,'$.id')='null' THEN 1 ELSE 0 END) AS cpus,
        SUM(CASE WHEN json_extract(m.value,'$.id')=?1 THEN 1 ELSE 0 END) AS self,
        json_extract(r.state,'$.seats') AS configured
      FROM (SELECT DISTINCT code FROM records) played JOIN rooms r ON r.code=played.code,
        json_each(r.state,'$.members') m
      WHERE json_extract(r.state,'$.status') IN ('playing','finished')
         OR (json_extract(r.state,'$.status')='cancelled' AND json_type(r.state,'$.forfeited')='true')
      GROUP BY r.code
    ), classified AS (
      SELECT r.role_key, r.n, r.code, CASE
        WHEN s.self=1 AND s.seats=s.configured AND s.seats IN (3,4) AND s.humans+s.cpus=s.seats
          THEN CASE WHEN s.humans=1 THEN 'cpu' ELSE 'online' END ELSE 'unknown' END AS mode
      FROM records r LEFT JOIN seat_counts s USING(code)
    ) SELECT role_key,mode,SUM(n) AS n,SUM(CASE WHEN code=?2 THEN n ELSE 0 END) AS room_n FROM classified GROUP BY mode,role_key
  `).bind(userId,roomCode).all();
  const out={cpu:{},online:{},unclassified:0};
  if(roomCode){out.cpuBeforeRoom={};out.onlineBeforeRoom={};}
  for(const {role_key,mode,n,room_n} of results){
    const key=Object.hasOwn(LEGACY_ROLE_RECORD,role_key)?LEGACY_ROLE_RECORD[role_key]:role_key;
    if(!keys.has(key))continue; // In particular, the pre-change 'no-quarter' loss record is not earned.
    if(mode==='unknown')out.unclassified+=n;
    else out[mode][key]=(out[mode][key]??0)+n;
    if(roomCode&&mode!=='unknown'&&n>room_n){
      const before=mode==='cpu'?out.cpuBeforeRoom:out.onlineBeforeRoom;
      before[key]=(before[key]??0)+n-room_n;
    }
  }
  return out;
}
