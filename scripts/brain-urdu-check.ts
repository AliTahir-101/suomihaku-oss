import pg from 'pg';
import {loadLocalDatabase} from './local-env';
import {brainLocalConnection} from '../src/lib/brain/local-policy';
import {readPublicStatistics} from '../src/lib/brain/public-read';
loadLocalDatabase();const db=new pg.Client({connectionString:brainLocalConnection(process.env),statement_timeout:3000});await db.connect();
try {console.log(await readPublicStatistics(db,{dataset:'languages-municipalities-2026',areas:['KU179'],periods:['2025'],measures:['vaerak-vaesto'],languages:['ur'],countries:['SSS'],ages:['SSS']}));}finally{await db.end()}
