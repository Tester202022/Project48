import axios from 'axios';

const ASAAS_API_KEY = "$aact_prod_000MzkwODA2MWY2OGM3MWRlMDU2NWM3MzJlNzZmNGZhZGY6OmIyNWE0OGU4LTMwYzgtNGE1Yi04NDAzLTA1OWRjOGM3ZDI1Zjo6JGFhY2hfMzVmOGUyZmYtZjFiMS00ZmQ2LThjYmUtMTU5N2E2YjM5MTY1";
const ASAAS_API_URL = "https://www.asaas.com/api/v3";
const key = "+5581991550804";

async function test() {
  const endpoints = [
    { method: 'get', url: `/pix/addressingKeys/${encodeURIComponent(key)}` },
    { method: 'get', url: `/pix/addressingKeys?addressingKey=${encodeURIComponent(key)}` },
    { method: 'get', url: `/pix/addressingKeys?key=${encodeURIComponent(key)}` },
    { method: 'get', url: `/pix/addressKeys/${encodeURIComponent(key)}` },
    { method: 'get', url: `/pix/addressKeys?addressKey=${encodeURIComponent(key)}` },
    { method: 'get', url: `/pix/addressingKeys/info/${encodeURIComponent(key)}` }
  ];

  for (const ep of endpoints) {
    try {
      console.log(`Testing ${ep.method.toUpperCase()} ${ep.url}...`);
      const response = await axios({
        method: ep.method,
        url: `${ASAAS_API_URL}${ep.url}`,
        headers: { access_token: ASAAS_API_KEY }
      });
      console.log(`SUCCESS on ${ep.url}:`, response.status, JSON.stringify(response.data).substring(0, 500));
      return;
    } catch (error: any) {
      if (error.response) {
        console.log(`FAILED ${ep.url}:`, error.response.status, JSON.stringify(error.response.data));
      } else {
        console.log(`FAILED ${ep.url}:`, error.message);
      }
    }
  }
}

test();
