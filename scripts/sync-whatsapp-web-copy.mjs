import { writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const rows = [
  [
    "Vinculá WhatsApp para responder manualmente desde el Centro de chat. No incluye campañas, plantillas, chatbots ni historial anterior.",
    "Link WhatsApp to reply manually from Chat Center. Campaigns, templates, chatbots and earlier history are not included.",
    "Vincule o WhatsApp para responder manualmente pelo Chat Center. Campanhas, modelos, chatbots e histórico anterior não estão incluídos.",
    "Associez WhatsApp pour répondre manuellement depuis le centre de discussion. Campagnes, modèles, chatbots et ancien historique ne sont pas inclus.",
    "Unganisha WhatsApp kujibu mwenyewe kutoka Chat Center. Kampeni, violezo, chatbot na historia ya awali hazijajumuishwa.",
  ],
  [
    "Esta conexión no es oficial de Meta. WhatsApp puede restringir o bloquear la cuenta. Usá únicamente una cuenta de prueba autorizada.",
    "This is not an official Meta connection. WhatsApp may restrict or ban the account. Use only an authorized test account.",
    "Esta conexão não é oficial da Meta. O WhatsApp pode restringir ou bloquear a conta. Use apenas uma conta de teste autorizada.",
    "Cette connexion n’est pas officielle Meta. WhatsApp peut restreindre ou bloquer le compte. Utilisez uniquement un compte de test autorisé.",
    "Muunganisho huu si rasmi wa Meta. WhatsApp inaweza kuzuia akaunti. Tumia akaunti ya majaribio iliyoidhinishwa pekee.",
  ],
  [
    "Solo el propietario puede administrar esta conexión.",
    "Only the Owner can manage this connection.",
    "Somente o proprietário pode gerenciar esta conexão.",
    "Seul le propriétaire peut gérer cette connexion.",
    "Mmiliki pekee anaweza kudhibiti muunganisho huu.",
  ],
  [
    "Número de WhatsApp con código de país",
    "WhatsApp number with country code",
    "Número do WhatsApp com código do país",
    "Numéro WhatsApp avec indicatif du pays",
    "Nambari ya WhatsApp pamoja na msimbo wa nchi",
  ],
  [
    "Método de vinculación",
    "Pairing method",
    "Método de vinculação",
    "Méthode d’association",
    "Njia ya kuunganisha",
  ],
  ["Código QR", "QR code", "Código QR", "Code QR", "Msimbo wa QR"],
  [
    "Código de vinculación",
    "Pairing code",
    "Código de vinculação",
    "Code d’association",
    "Msimbo wa kuunganisha",
  ],
  [
    "Entiendo los riesgos y tengo autorización para vincular este número.",
    "I understand the risks and am authorized to link this number.",
    "Entendo os riscos e tenho autorização para vincular este número.",
    "Je comprends les risques et suis autorisé à associer ce numéro.",
    "Ninaelewa hatari na nimeruhusiwa kuunganisha nambari hii.",
  ],
  [
    "Vincular dispositivo",
    "Link device",
    "Vincular dispositivo",
    "Associer un appareil",
    "Unganisha kifaa",
  ],
  [
    "Dispositivo vinculado",
    "Device linked",
    "Dispositivo vinculado",
    "Appareil associé",
    "Kifaa kimeunganishwa",
  ],
  [
    "La vinculación terminó. Iniciá de nuevo.",
    "Pairing ended. Start again.",
    "A vinculação terminou. Comece novamente.",
    "L’association est terminée. Recommencez.",
    "Kuunganisha kumekamilika. Anza tena.",
  ],
  [
    "Esperando vinculación…",
    "Waiting for pairing…",
    "Aguardando vinculação…",
    "En attente d’association…",
    "Inasubiri kuunganishwa…",
  ],
  [
    "En WhatsApp abrí Dispositivos vinculados y vinculá solamente el número indicado. El QR se actualiza automáticamente.",
    "In WhatsApp, open Linked devices and link only the number entered above. The QR code updates automatically.",
    "No WhatsApp, abra Dispositivos conectados e vincule somente o número informado acima. O QR é atualizado automaticamente.",
    "Dans WhatsApp, ouvrez Appareils connectés et associez uniquement le numéro indiqué. Le QR est actualisé automatiquement.",
    "Kwenye WhatsApp, fungua Vifaa vilivyounganishwa na uunganishe nambari iliyo juu pekee. QR inasasishwa kiotomatiki.",
  ],
  [
    "No se pudo completar la operación. Verificá el estado antes de reintentar; una desconexión puede seguir pendiente.",
    "The operation could not be completed. Check its status before retrying; disconnection may still be pending.",
    "Não foi possível concluir a operação. Verifique o estado antes de tentar novamente; a desconexão pode estar pendente.",
    "L’opération n’a pas pu aboutir. Vérifiez son état avant de réessayer ; la déconnexion peut être en attente.",
    "Operesheni haikukamilika. Angalia hali kabla ya kujaribu tena; kukata muunganisho kunaweza bado kusubiri.",
  ],
  [
    "¿Desconectar este dispositivo vinculado?",
    "Disconnect this linked device?",
    "Desconectar este dispositivo vinculado?",
    "Déconnecter cet appareil associé ?",
    "Ukatize muunganisho wa kifaa hiki?",
  ],
  [
    "Actualizar estado",
    "Refresh status",
    "Atualizar estado",
    "Actualiser l’état",
    "Sasisha hali",
  ],
];
for (const [index, language] of ["en", "pt", "fr", "sw"].entries()) {
  const file = `public/locales/${language}.json`;
  // Preserve existing byte formatting and legacy duplicate keys. Do not
  // normalize unrelated translations or change their effective values.
  const original = execFileSync("git", ["show", "HEAD:" + file], {
    encoding: "utf8",
  });
  const dictionary = JSON.parse(original);
  const entries = rows
    .filter((row) => !Object.hasOwn(dictionary, row[0]))
    .map(
      (row) =>
        "  " + JSON.stringify(row[0]) + ": " + JSON.stringify(row[index + 1]),
    );
  const end = original.lastIndexOf("}");
  writeFileSync(
    file,
    entries.length
      ? original.slice(0, end).trimEnd() + ",\n" + entries.join(",\n") + "\n}\n"
      : original,
  );
}
