import dns from 'node:dns';

// Force Node to use Google DNS for SRV lookups (bypasses ISP blocking)
dns.setServers(['8.8.8.8', '8.8.4.4']);