export const idempotencyClaimSetScript = "local v=redis.call('GET',KEYS[1]); if not v then return 0 end; local ok,obj=pcall(cjson.decode,v); if not ok or obj.token ~= ARGV[1] then return 0 end; return redis.call('SET',KEYS[1],ARGV[2],'EX',ARGV[3])";

export const idempotencyClaimDeleteScript = "local v=redis.call('GET',KEYS[1]); if not v then return 0 end; local ok,obj=pcall(cjson.decode,v); if not ok or obj.token ~= ARGV[1] then return 0 end; return redis.call('DEL',KEYS[1])";
