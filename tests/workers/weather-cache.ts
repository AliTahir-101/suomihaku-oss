import {WeatherCache as Base} from "../../src/workers/weather";
export class WeatherCache extends Base {
  private time=Date.parse("2026-10-15T12:00:00Z"); private fail=false;
  protected override now() {return this.time;}
  protected override async provider() {
    const count=(await this.ctx.storage.get<number>("test-count"))??0;
    await this.ctx.storage.put("test-count",count+1);
    if(this.fail)throw Error("FMI_TEST_FAILURE");
    return {generated:new Date(this.time).toISOString(),latitude:62,longitude:25,points:[]};
  }
  async control(body:{advance?:number;fail?:boolean}) {
    this.time+=body.advance??0;this.fail=body.fail??false;
    const records=await this.ctx.storage.list();
    return {count:records.get("test-count"), keys:[...records.keys()]};
  }
}
export default {async fetch(request:Request,env:WeatherEnv) {
  const stub=env.WEATHER_CACHE.getByName("national-v1") as unknown as WeatherCache;
  const body=await request.json() as {kind:string;place?:string;point?:unknown;advance?:number;fail?:boolean};
  return Response.json(new URL(request.url).pathname==="/control" ? await stub.control(body) : await stub.snapshot(body));
}};
