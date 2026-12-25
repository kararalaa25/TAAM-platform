-- khamsat_demo_cleanup.sql
-- Removes ALL [DEMO] services and [DEMO] requests inserted by khamsat_demo_seed.sql.

delete from service_requests where title like '[DEMO]%';
delete from services where title like '[DEMO]%';
