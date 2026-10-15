# FMI parser fixtures

Public FMI responses captured 15 October 2026. Forecast: Helsinki HARMONIE point simple WFS, temperature and wind speed, 180-minute steps. Warnings: first two entries of the English fat Atom feed, all supplied languages retained; polygons removed because this prototype uses declared regional codes only. This reduced fixture is not a complete national warning snapshot.

Source: Finnish Meteorological Institute, https://opendata.fmi.fi/wfs and https://alerts.fmi.fi/cap/feed/atom_en-GB.xml. CC BY 4.0: https://en.ilmatieteenlaitos.fi/open-data-licence. Fixtures are historical, never displayed as current weather.

`history.xml` is a two-day, one-station excerpt of the national daily multipoint response captured 15 October 2026. It preserves missing fields and source field order, with other stations removed for a small deterministic parser fixture.

forecast-precipitation.xml: FMI CC BY 4.0, captured 2026-10-15, Jyväskylä HARMONIE point/simple, 19:00–21:00 UTC, hourly temperature/windspeedms/smartsymbol/precipitation1h. Official metadata https://opendata.fmi.fi/meta?observableProperty=forecast&param=precipitation1h identifies one-hour sum and mm/h. No rain-versus-snow amount inference.
