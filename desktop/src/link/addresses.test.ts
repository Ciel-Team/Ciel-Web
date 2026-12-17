import { describe, expect, it } from 'vitest';
import type { NetworkInterfaceInfo } from 'node:os';
import { lanAddresses } from './addresses';

const address = (ip: string, internal = false) => ({ address: ip, family: 'IPv4', internal } as NetworkInterfaceInfo);
describe('LAN address selection', () => {
  it('prefers Wi-Fi and Ethernet and keeps alternate private addresses', () => {
    const interfaces = { 'vEthernet (WSL)': [address('172.20.0.1')], 'Wi-Fi': [address('192.168.1.4')],
      Ethernet: [address('10.0.0.2')], Loopback: [address('127.0.0.1', true)], Public: [address('8.8.8.8')] };
    expect(lanAddresses(interfaces, (ip) => !ip.startsWith('8.'))).toEqual(['192.168.1.4', '10.0.0.2', '172.20.0.1']);
  });
});
