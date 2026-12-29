export const schemaSample='{"type":"object","required":["id"],"properties":{"id":{"type":"integer"}}}'
export const jsonPathSample='$.items[*].nama'
export const cronTimeZones=['UTC','Asia/Jakarta','Asia/Makassar','Asia/Jayapura','Asia/Singapore','Asia/Tokyo','Europe/London','Europe/Berlin','America/New_York','America/Los_Angeles','Australia/Sydney'] as const
export const cronPresets=[['Setiap menit','* * * * *'],['Setiap jam','0 * * * *'],['Setiap hari pukul 08.00','0 8 * * *'],['Hari kerja pukul 08.00','0 8 * * 1-5'],['Tanggal 1 pukul 08.00','0 8 1 * *']] as const
