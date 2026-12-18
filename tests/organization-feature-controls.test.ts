import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { managementIntegration,integrationEnabled,integrationSaveRows } from "../src/utils/IntegrationAvailabilityUtils.ts";
const source=(path:string)=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
void test('AI routes use the same fail-closed organization gate without affecting messages/history',()=>{
 for(const path of ['/agents','/agents/new','/agents/example','/knowledge'])assert.equal(managementIntegration(path),'ai');
 assert.equal(managementIntegration('/conversations'),null);
 assert.equal(integrationEnabled(undefined,'ai'),false);
 assert.equal(integrationEnabled({revision:0,integrations:[{id:'ai',name:'AI',enabled:false}]},'ai'),false);
 assert.deepEqual(integrationSaveRows({revision:4,integrations:[{id:'ai',name:'AI',enabled:true},{id:'whatsapp_web',name:'QR',enabled:false}]}),[{id:'ai',enabled:true},{id:'whatsapp_web',enabled:false}]);
});
void test('Super Admin explains operational effects and keeps explicit revision-checked save',()=>{
 const form=source('src/components/platform/PlatformIntegrationAvailability.tsx');
 assert.match(form,/row.id === "ai"/);
 assert.match(form,/row.id === "whatsapp_web"/);
 assert.match(form,/pago/);assert.match(form,/historial/);assert.match(form,/ya autorizado/);
 const query=source('src/queries/useIntegrationAvailability.ts');
 assert.match(query,/p_expected_revision: input.revision/);assert.match(query,/p_request_id: input.requestId/);
 assert.match(query,/onError: \(\) =>/);assert.match(query,/platform-integration-availability/);
});
void test('QR composer holds customer sends while preserving private notes and history',()=>{
 const footer=source('src/components/ChatFooter.tsx');
 assert.match(footer,/!privateNoteMode && conv\?\.service === "whatsapp-web"/);
 assert.match(footer,/integrationEnabled\(featureAvailability.data,"whatsapp_web"\)/);
 assert.match(footer,/featureAvailability.isError/);assert.match(footer,/featureAvailability.refetch/);
});
void test('feature-control explanations are available in every supported locale',()=>{
 for(const lang of ['en','pt','fr','sw']){
  const entries=JSON.parse(source('public/locales/'+lang+'.json')) as Record<string,string>;
  for(const path of ['src/components/IntegrationManagementGate.tsx','src/components/platform/PlatformIntegrationAvailability.tsx','src/components/ChatFooter.tsx']){
   for(const [,key] of source(path).matchAll(/t\(\s*"([^"\n]+)"/g)) {
    if (/deshabilit|Deshabilitar|Funciones e integraciones|Módulo de IA|Controla Agentes/.test(key)) assert.ok(entries[key],lang+': '+key);
   }
  }
 }
});
