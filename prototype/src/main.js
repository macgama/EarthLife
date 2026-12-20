// Point d'entrée du prototype EarthLife.
import * as THREE from 'three';
import { CITIES } from './cities.js';
import { createPicker, placeFromCity } from './picker.js';
import { fetchWeather, forcedWeather, gameplayModifiers } from './weather.js';
import { sunPosition, localTimeLabel } from './sun.js';
import { createChunkedGrid, nearestFree, nearestOpen, nearestFit, buildingNear, buildingAt, lineFree, groundAt, groundNormal, isFree, getAt, PROP } from './collision.js';
import { buildingFloor } from './terrain.js';
import { createWorldStore, createTileLoader, useProceduralWorld, tileTemplate, addFeatures } from './world.js';
import { DEM_ATTRIBUTION } from './dem.js';
import { createChunkManager, VIEW_RADIUS, GROUND_DETAILS, setRuesDetail } from './chunks.js';
import { bakeStats } from './ombres-sol.js';
import {
  createSurvivor, updateSurvivor, rollLoot, addLoot, useBest, ITEMS, WEAPONS, weaponDamage, CONSUMABLE_KEYS, wakeAfterDeath,
  offlineRecovery, fatigueEffects, wearWeapon, deathPenalty, discardText, discardedBy, equipFrom, bagUsed, bagCapacity, wornKey,
  removePack, packSurplus, packSwapRefusal, PACK_REMOVE_FULL, SICK, FEMININE_ITEMS, GEAR_SLOTS, SLOT_LABEL, gearStats, wearGuard, recoverGear, heldOnGround,
} from './survival.js';
import { createRenderer, makeBeacon, cutaway, roofTop } from './scene.js';
import { setBati } from './batiment-style.js';
import { createCharacters } from './characters.js';
import { shoot as fireShot, shotWave, SHOT, SHOT_TEXT } from './tir.js';
import { createTirView } from './tir-view.js';
import { createEffectsView } from './effets-view.js';
import { createSon } from './son.js';
import { actionSound } from './son-logic.js';
import { surfaceUnder } from './son-sol.js';
import { createAtmosphere } from './atmosphere.js';
import { createInput } from './input.js';
import {
  ZOOM, clampZoom, zoomMax, pitchFloor, viewRadius, waveCap, edgeCap, smoothZoom, effectiveAspect, readViewPrefs,
  writeViewPrefs,
} from './view.js';
import {
  BASSE, clampBasseDist, clampBassePitch, approachK, boomLimit, boomSmooth, lowPose, blendPose, recenterDelta, flankAlerts,
  halfFovH,
} from './camera-basse.js';
import { createFlancs } from './flancs.js';
import { createNoms } from './noms-view.js';
import { pickNames } from './noms-choix.js';
import { addressLabel } from './rues-noms.js';
import { PLAYER, createPlayer, createZombieDirector, updatePlayer, playerAttack, urbanDensity, targetZombieCount } from './game.js';
import {
  planDelivery, questText, updateQuest, currentTarget, placeWith, refugeQuest, offerMissions, questReward, missionLine,
  durationLabel as questDuration,
} from './quest.js';
import { createSaveStore, LIMITS, PRESENCE_KEY, exportFileName, SAVE_MESSAGES, isBlankSave, searchedWhole, searchOldest } from './save.js';
import { createRefuge, clockLabel, durationLabel, TAKEN_TEXT } from './refuge.js';
import { FICHE, ficheOf } from './fiche.js';
import { kindLabel, countsLabel, countOf, chestCap, moveItems, depositAll, prepareBag, storeItems, refugeWarmth, TIMES } from './base.js';
import { frontVector, nextNightChange, nightKey, utcOffsetFor, clockTargets, HORDE } from './horde.js';
import { craft, canCraft, craftTime, craftNoise, fieldReady, RECIPES, recipeRows, rollPlan, PLAN_FOUND_TEXT } from './crafting.js';
import { ambushCount, ambushSpots, ambushText } from './embuscade.js';
import { rollRoomLoot, roomTitle, clearPlanCache, lodgerCount, lodgerSpots, LODGE } from './interieur.js';
import { buildingResume, savedLine } from './reprise-batiment.js';
import { createInteriorView } from './interieur-view.js';
import { CAMERA as INTERIOR_CAMERA, alignedYaw, approachAngle, indoorView, centerWeight } from './interieur-lumiere.js';
import { createInteriorGame } from './interieur-jeu.js';
import { PROP_KINDS, PROP_TEXTS, rollPropLoot, propTime, propLabel, propLootText, goneChecker } from './props.js';
import { createFinds, leftText as findsLeftText } from './trouvailles.js';
import { createDressing } from './habillement.js';
import { createPropsView } from './props-view.js';
import { createFloreView } from './flore-view.js';
import { tickVivant, VIVANT_ON } from './vivant.js';
import { moisDe, balleVisible } from './champs.js';
import { createBaseView } from './base-view.js';
import { createHabitantsView } from './habitants-view.js';
import { habitantCount, HABITANT_TEXT } from './habitants.js';
import {
  createRefugePanel, createCard, onlineChoiceCard, survivorCard, reportCard, followCard, myDataCard, eraseCard, exportCard,
  zonesCard, ONLINE_TEXTS, ACCOUNT_TEXTS,
} from './panels.js';
import { createHud, distanceText } from './hud.js';
import { createRideGame, createRideOverlay } from './trajet.js';
import { createCarGame } from './conduite.js';
import { chaseDelta } from './voiture.js';
import { createCampagne } from './campagne-jeu.js';
import { saisonDe, dateDuMois, mur as plantMure } from './campagne.js';
import { createDriveMap } from './conduite-carte.js';
import { networkOf, lineTitle } from './transport.js';
import { addStep, statsCard, MAX_STEP_M } from './stats.js';
import { bucketFor, addXp, effectsOf, craftXp, levelUpText, resetSkills, GAIN } from './skills.js';
import { createMinimap } from './minimap.js';
import { makeMapMarks } from './carte-marques.js';
import { createFlowField, reachableFrom } from './flowfield.js';
import { makeProjection } from './geo.js';
import { createTerritoryStore } from './territory-store.js';
import { createCommuneCache } from './commune.js';
import { createResilientBlocks } from './ville-jeu.js';
import { createCityGame } from './ville-ecran.js';
import { createSeasonNet } from './net/season.js';
import { LEVEL_KEYS } from './quartier.js';
import { encodeResume, decodeResume } from './reprise.js';
import { switchSlot, adoptLegacy, slotOf, isSlot } from './emplacements.js';
import { RELAUNCH_KEY, encodeRelaunch, decodeRelaunch, relaunchLines, callerOf } from './relance.js';
// Icônes (HUD, chargement, fin) sous un espace de noms : pas de conflit avec d'autres imports nommés.
import * as icons from './icons.js';
// Jeu à plusieurs : une couche posée à côté du jeu solo (spécification 7).
import { createOnline, NULL_ONLINE, ONLINE, serverFromParams } from './online.js';
import { FLAGS, nameOf, sectorOf } from './net/protocol.js';
import { BUILD } from './net/build.js';
import { zoneStatus, removeZone, metersBetween as zoneMeters } from './privacy.js';
import { SHARE_TEXTS, gameUrl, inviteUrl, shareLink, shareNote } from './partage.js';
import {
  FRIEND_TEXTS, friendLink, codeFromParams, pendingFriend, friendErrorText, needAccountCard, friendsCard, friendCard, blockCard,
  inviteCard, enterCodeCard, acceptCard, addedCard, whereMap, orderFriends, joinTarget, friendPins,
} from './amis.js';
import { normFriendCode, showFriendCode, FRIEND_RULES } from './net/amis.js';
import { REDUCED_LOOT, searchedLabel } from './shared-world.js';
// Compte facultatif (spécification des comptes, 5.8) : partie sauvegardée sur le serveur, autre appareil.
import { createAccount, NULL_ACCOUNT } from './account.js';
import { createDepot } from './depot-jeu.js';
import { createAccountUi } from './account-ui.js';

const PREFETCH_RADIUS = 600; // tuiles demandées à l'avance autour du joueur
const QUEST_RADIUS = 700;
const WEATHER_REFRESH_MS = 15 * 60 * 1000;
const WEATHER_RETRY_MS = 2 * 60 * 1000;
const HOME_RADIUS = 1500; // lieu choisi à 1 500 m ou moins du refuge : retour au refuge ; au-delà, expédition
const $ = (id) => document.getElementById(id);
const lowPower = window.matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 600;
if (window.matchMedia('(pointer: coarse)').matches) document.body.classList.add('touch');

// ---------- Menu : choix du lieu de départ sur la carte du monde ----------
const params = new URLSearchParams(location.search);
// Sauvegarde : heure de celle du retour au menu (null : rien d'écrit), pour la ligne « Partie sauvegardée » ; avis de la dernière sortie d'un
// bâtiment. Déclarés avant tout appel : syncMenu (donc renderSaveLine) tourne dès le chargement.
let savedAt = null;
let savedToastAt = -Infinity;
const DEBUG = params.get('debug') === '1';
// Relief réel (altitude des tuiles AWS Terrain Tiles) : pas activé par défaut, ?relief=1 dans l'adresse. Sans lui, ou
// si l'altitude n'arrive pas, le jeu est plat exactement comme avant.
const reliefRequested = () => params.get('relief') === '1';
// Intérieur des bâtiments (« Plan 3D », interieur.js) : en jeu normal ; les essais (?debug=1) gardent la fouille depuis la façade
// (leurs scénarios la supposent), sauf avec ?interieur=1 ; ?interieur=0 le coupe partout.
const INTERIOR_ON = params.get('interieur') === '1' || (params.get('interieur') !== '0' && !DEBUG);
// Fenêtre « Trouvé » (trouvailles.js) après une fouille ou un démontage : en jeu normal ; les essais (?debug=1) ramassent tout seuls
// comme avant (leurs scénarios le supposent), sauf avec ?trouve=1 ; ?trouve=0 la coupe partout.
const FINDS_ON = params.get('trouve') === '1' || (params.get('trouve') !== '0' && !DEBUG);
// Sons (son.js) : le contexte audio démarre au premier geste du joueur en jeu normal ; les essais (?debug=1) le laissent éteint
// (un moteur audio qui tourne coûte du temps d'image, et leurs mesures de durée sont serrées), sauf avec ?son=1 ; ?son=0 le coupe partout.
// Le bouton « Sons » démarre toujours le contexte, même dans les essais.
const SOUND_AUTOSTART = params.get('son') === '1' || (params.get('son') !== '0' && !DEBUG);
// Vue des intérieurs : « bullet » (défaut) = caméra de dessus et noir, on ne voit que ce que la lampe éclaire ; ?interieurvue=decor garde
// la caméra et la visibilité d'avant, seuls les sols, murs, meubles et lampes changent de style.
const INTERIOR_DARK = params.get('interieurvue') !== 'decor';
// Un paramètre inconnu (?weather=foo) laisserait la liste vide : on ne garde que les valeurs proposées.
const setOption = (select, value) => { if (value && [...select.options].some((o) => o.value === value)) select.value = value; };
setOption($('weather-mode'), params.get('weather'));
setOption($('time-mode'), params.get('time'));

// ---------- Sauvegarde (save.js) : lue avant le menu, qui montre le refuge et le sac perdu ----------
let session = null;
let starting = false;
let firstLaunch = true; // récupération hors ligne : une seule fois par page
let homePending = true; // refuge disparu, siège d'absence : une fois par page, à la première session au refuge
// Compte (account.js), créé plus bas après le jeu à plusieurs ; NULL_ACCOUNT d'ici là et avec ?online=0.
let account = NULL_ACCOUNT;
let accountUi = null;
// Territoire (villes sauvées, ville en cours : « Sauver sa ville ») : rangé sous sa propre clé, écrit par la sauvegarde
// dans le même lot (companion), exporté et importé avec elle.
const localStore = (() => { try { return window.localStorage; } catch { return null; } })();
const territoryStore = createTerritoryStore({
  storage: localStore,
  fresh: params.get('fresh') === '1',
  onDirty: () => saveStore.markDirty(),
  onExternal: (e) => setTimeout(() => onSaveExternal(e), 0),
});
// Écrivain de la vie précédente de cet onglet (rechargé par « Reprendre ici », une reprise ou un import : sessionStorage reste d'une
// page à l'autre) : ses dernières écritures ne sont pas celles d'une autre page (save.js, judge).
const PREV_LIFE_KEY = 'earthlife.prevlife';
const previousLife = (() => { try { return sessionStorage.getItem(PREV_LIFE_KEY); } catch { return null; } })();
const saveStore = createSaveStore({
  fresh: params.get('fresh') === '1',
  previous: previousLife,
  // Différé : la carte, le HUD et les cartes de jeu n'existent pas encore pendant la création du magasin.
  onExternal: (e) => setTimeout(() => onSaveExternal(e), 0),
  beforeWrite: copyLive,
  // Copie de la partie sur le serveur, si un compte est connecté (différé comme onExternal : le compte n'existe pas
  // encore quand ?fresh=1 écrit la partie neuve).
  onWrite: (e) => setTimeout(() => account.onSaveWrite(e), 0),
  companion: territoryStore,
});
const save = saveStore.save;
// Fiches des communes trouvées, lecteur de pâtés (travailleur, puis calcul sur la page s'il ne démarre pas) et jeu de la ville.
const communes = createCommuneCache(localStore);
const blocksClient = createResilientBlocks({ makeWorker: () => new Worker(new URL('./blocks-worker.js', import.meta.url), { type: 'module' }) });
let city = null;
// Où sont mes amis (étape 2, voir pollFriends) : déclaré ici, le salon des villes le lit dès sa première image.
const friendsLive = { friends: [], where: {}, max: FRIEND_RULES.max, pending: null, listAt: 0, whereAt: 0, busy: false };
const FRIEND_LIST_MS = 120000;
// Essais (?debug=1&friendPollMs=3000) : lecture plus rapprochée, jamais sous 3 s (le serveur permet 30 lectures par minute).
const FRIEND_POLL_MS = DEBUG ? Math.min(60000, Math.max(3000, Number(params.get('friendPollMs')) || FRIEND_RULES.wherePollMs)) : FRIEND_RULES.wherePollMs;
const seasonCityOf = (level, key) => city?.cityOf?.(level, key) ?? null;
// Saisons (net/season.js) : créé avec le jeu à plusieurs ; null sans lui.
let seasonNet = null;
// Ses propres démontages (72 h, sauvegarde) ; ceux des autres viennent du jeu en ligne.
const dismantledGone = goneChecker(() => save.dismantled);
// Saison du monde construit (campagne.js), lue au départ de chaque partie.
let worldSeason = 'ete';
// La voiture garée que le joueur a réparée est devenue « sa » voiture (conduite.js) : elle ne repousse pas à sa place.
const localGone = (id) => dismantledGone(id) || save.car?.from === id;
// ?fresh=1 ne sert qu'une fois : un rechargement à la main ne doit pas effacer la partie.
if (params.has('fresh')) history.replaceState(history.state, '', urlWithout('fresh'));

const picker = createPicker({
  root: $('menu'), cities: CITIES, onChange: (place) => { updatePlayLabel(place); city?.placeChosen(place); },
  // « Autour de moi » et « Protéger ce lieu » : picker.js range la zone ; le jeu en ligne relit la liste.
  onMyPosition: () => zonesUpdated(), onProtect: () => zonesUpdated(),
});
// Sauver sa ville (src/ville-ecran.js) : niveau du menu, choix de la ville, compteurs, nuits, fin de ville. `host` : ce que
// la partie lui prête (cartes, HUD, session, sauvegarde).
city = createCityGame({
  document, params, save, saveStore, store: territoryStore, communes, client: blocksClient, picker,
  homeLatLon, geoDistance, HOME_RADIUS, template: () => tileTemplate(),
  setLoading, showCard, toast, getSession: () => session, placePlayer, renderConditions, refugeCtx, markSearched, afterClaim,
  startGame, toMenu, saveDirty: () => saveStore.markDirty(), saveFlush: (why) => saveStore.flush(why),
  onLevelChange: (place) => updatePlayLabel(place),
  // Saison : lus au moment du besoin (ils n'existent pas encore ici).
  get seasonNet() { return seasonNet; }, get account() { return account; }, get online() { return online; },
  openAccount: () => accountUi?.open('login'),
  // Plusieurs personnages : l'emplacement dont la partie tient la racine, et le changement de personnage (hors partie).
  activeSlot: () => slotOf(save), enterSlot: (slot, opts) => enterSlot(slot, opts), dropSlot: (slot) => dropSlot(slot),
  // Les villes de la saison viennent d'être relues : les repères d'amis qui s'y posent prennent leur place.
  seasonCitiesChanged: () => refreshFriendPins(),
});
city.initMenu();
picker.setFriendPinHandler?.((gid) => friendPinTapped(gid));

// ---------- Jeu à plusieurs (online.js) ----------
// ?online=0 : NULL_ONLINE, aucune requête. Sans ?server= local, le jeu parle au vrai serveur (ONLINE.enabledByDefault,
// vrai depuis le lot G) ; le joueur choisit ensuite « Jouer à plusieurs » ou « Jouer seul ».
const storage = (() => { try { return window.localStorage; } catch { return null; } })();
let zones = picker.getZones(); // zones privées (privacy.js), rangées par picker.js, jamais envoyées
const serverParam = params.get('server');
const online = params.get('online') === '0' ? NULL_ONLINE : createOnline({
  server: serverFromParams(params, ONLINE.server), storage,
  // Empreinte du jeu publié (net/build.js, réécrit à la publication) : champ `c` du hello, pour les mesures seulement.
  build: BUILD,
  // Traces et refuge d'un lieu situé dans une zone privée : jamais partagés.
  isPrivate: (lat, lon) => zoneStatus(zones, lat, lon).kind === 'private',
  // Alerte de suivi accélérée pour les tests (?debug=1&followScale=60).
  followScale: DEBUG ? Math.min(600, Math.max(1, Number(params.get('followScale')) || 1)) : 1,
  // Connecté à un compte : sa session remplace le jeton anonyme (lue à chaque hello, jamais montrée au débogage).
  session: () => account.session,
});
// Jeu en ligne actif sur cette page (le transport n'existe que si un serveur est utilisable).
const onlineOn = online.transport !== null;
// Saison : même serveur, la session du compte en tête de chaque requête (ni compte ni jeu en ligne : indisponible).
if (onlineOn) seasonNet = createSeasonNet({ server: serverFromParams(params, ONLINE.server), session: () => account.session, online });
// ?server= refusé (seule la machine locale est acceptée) : dit par un toast avec ?debug=1 (section 6.2).
let serverNotice = DEBUG && !!serverParam && !onlineOn && params.get('online') !== '0';
const LIVE = new Set(['en-ligne', 'lent', 'couronne']);
let othersView = null; // others-view.js, chargé à la première partie en ligne
let frameNow = Date.now(); // heure de l'appareil, lue au début de chaque image
let menuOnlineAt = 0; // dernier rafraîchissement du bloc en ligne du menu
online.on('status', () => onOnlineStatus());
online.on('name', () => renderOnlineMenu());
// Démontages des autres : cachés tout de suite (chunks.markGone), tache d'huile comprise.
online.on('gone', (ids) => {
  const s = session;
  if (s?.store.source === 'tiles') for (const id of ids) s.chunks.markGone(id);
});
online.on('refuges', () => { if (session) session.flagsDirty = true; });
online.on('gesture', ({ sid, k }) => othersView?.bubble(sid, k));
online.on('follow', ({ sid }) => showFollow(sid));
online.on('ack', (e) => {
  if (!e.ok && e.why === 'taken' && e.notify) toast("Refuge non partagé : un autre survivant s'y était installé avant toi", 6);
});
// Compte facultatif : même serveur que le jeu à plusieurs ; inactif avec ?online=0 ou sans jeu en ligne.
if (onlineOn) {
  account = createAccount({
    server: serverFromParams(params, ONLINE.server), enabled: true, storage,
    save: {
      storedText: () => saveStore.storedText, readOnly: () => saveStore.readOnly, isBlank: blankSaveText,
      importText: (text) => saveStore.importText(text), wipe: () => saveStore.wipe(),
    },
    online: { anonToken: () => online.anonToken(), forgetIdentity: () => online.forgetIdentity(), relink: (o) => online.relink(o),
      get accountsOpen() { return online.accountsOpen; } },
    // Reprise et carte de conflit seulement au menu (section 5.8).
    menuShown: () => !$('menu').classList.contains('hidden'),
    onReload: (o) => reloadPage(o),
  });
  online.on('session', () => account.sessionRefused());
  // Connexion ou déconnexion : le bloc « Saison 1 » du menu relit l'inscription.
  let wasIn = false;                                                            // les dons non confirmés repartent à l'arrivée du compte, pas à chaque changement d'état de la copie en ligne
  account.on('state', () => {
    const isIn = account.state === 'in';
    if (!isIn) { resetFriendsLive(); depot.reset(); }
    else if (!wasIn) setTimeout(() => depot.replay(), 0);
    wasIn = isIn;
    city.seasonChanged();
    // Connexion faite pour accepter une invitation d'ami : la carte revient quand le formulaire du compte s'est refermé.
    if (friendWait.get()) setTimeout(() => { renderFriendsMenu(); offerPendingFriend(); }, 800);
  });
}
// Boîte de dépôt entre amis (depot-jeu.js, étape 4) : dons et retraits du sac. Le survivant est celui de la partie en cours (le même sac
// que la sauvegarde) ; sans partie, le sac enregistré. Sans compte connecté, rien ne s'affiche et rien ne part.
const depot = createDepot({
  account, save,
  survivor: () => session?.survivor ?? { inventory: save.survivor.bag ??= {}, pack: save.survivor.pack ?? null },
  markDirty: () => saveStore.markDirty(), flush: (why) => saveStore.flush(why),
  canWrite: () => !saveStore.readOnly,
  bytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
});
// Écouteurs posés après ceux de save.js (créé plus haut) : la partie est écrite d'abord, puis envoyée. Une erreur du
// jeu en ligne n'empêche pas l'envoi de la partie.
window.addEventListener('pagehide', () => {
  try { online.bye(); } catch (e) { console.warn('online.bye', e); }
  account.pagehide();
});
// Page rendue par le cache de navigation (retour arrière) : le client fermé à pagehide repart.
window.addEventListener('pageshow', (e) => { if (e.persisted) online.start(); });
document.addEventListener('visibilitychange', () => {
  try { online.hidden(document.hidden); } catch (e) { console.warn('online.hidden', e); }
  city.onHidden(document.hidden);
  account.hidden(document.hidden);
});
// Le refuge actuel (ou aucun, après ?fresh=1) est renvoyé à chaque welcome ; hors zone privée seulement.
online.refuge(save.base?.id ?? null);

// Icônes de toute la page ([data-icon]), dessinées une fois ; ensuite setIcon seulement quand l'une d'elles change.
icons.replaceIcons(document);
const urlPlace = placeFromParams(params);
if (urlPlace) picker.setPlace(urlPlace, { fly: false });
// Arrivé par un lien « Inviter ici » (src/partage.js) : un mot d'accueil au menu jusqu'à la première partie.
const arrivedByInvite = params.get('ami') === '1' && !!urlPlace;
// Lien d'ami (?code=, src/amis.js) : le code attend 24 h dans le stockage (le temps de créer ou d'ouvrir un compte) et quitte
// la barre d'adresse tout de suite ; la carte « Un ami t'invite » s'ouvre au menu, jamais en partie.
const friendWait = pendingFriend(storage);
let friendOffered = false;
if (params.has('code')) {
  const fromLink = codeFromParams(params);
  if (fromLink) friendWait.set(fromLink);
  history.replaceState(history.state, '', urlWithout('code'));
}
syncMenu();

function placeFromParams(p) {
  const lat = parseFloat(p.get('lat')), lon = parseFloat(p.get('lon'));
  if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 85 && Math.abs(lon) <= 180) {
    return { lat, lon, name: p.get('name') || 'Point choisi', area: p.get('area') || `${lat.toFixed(3)}, ${lon.toFixed(3)}` };
  }
  const city = CITIES.find((c) => c.id === p.get('city'));
  return city ? placeFromCity(city) : null;
}

// Distance en mètres entre deux points { lat, lon }.
function geoDistance(a, b) {
  const p = makeProjection(a.lat, a.lon).toLocal(b.lat, b.lon);
  return Math.hypot(p.x, p.z);
}

function homeLatLon() {
  return save.base ? { lat: save.base.lat, lon: save.base.lon } : null;
}

// Drapeau de session posé par « Reprendre ici » en partie : la page rechargée relance la partie au lieu d'ouvrir le menu.
const RESUME_KEY = 'earthlife.reprise';

// Adresse de la page sans un paramètre (fresh), pour l'historique et les rechargements.
function urlWithout(name) {
  const u = new URL(location.href);
  u.searchParams.delete(name);
  return u.toString();
}

// Après un import ou une reprise (« Reprendre ici ») : la partie en mémoire a changé, on recharge sans ?fresh.
// Rechargement voulu : la présence de cette page reste valable le temps du démarrage de la suivante, qui sait que cette page
// était la sienne (PREV_LIFE_KEY).
function holdForReload() {
  saveStore.holdPresence();
  try { sessionStorage.setItem(PREV_LIFE_KEY, saveStore.writer); } catch { /* sans stockage de session : une autre page de plus au pire */ }
}

function reloadClean() {
  holdForReload();
  location.replace(urlWithout('fresh'));
}

// Rechargement demandé par le compte : reprise de la partie du compte, ou ?fresh=1 après « Me déconnecter et
// effacer la partie ici ».
function reloadPage({ fresh = false } = {}) {
  if (!fresh) { reloadClean(); return; }
  const u = new URL(location.href);
  u.searchParams.set('fresh', '1');
  holdForReload();
  location.replace(u.toString());
}

// Partie vide (save.js, isBlankSave) d'un texte rangé ou reçu du serveur ; illisible : pas vide (jamais écrasée).
function blankSaveText(text) {
  try {
    return isBlankSave(JSON.parse(text));
  } catch {
    return false;
  }
}

// Résumé d'une partie pour la carte de conflit : refuge, nuits tenues, heure de la sauvegarde. La partie du serveur
// n'est pas encore validée : chaque champ est vérifié ici.
function describeSave(data) {
  const b = data && typeof data === 'object' ? data.base : null;
  const name = b && typeof b === 'object' ? (typeof b.place?.name === 'string' && b.place.name ? b.place.name.slice(0, 60) : kindLabel(b.kind) || 'refuge') : '';
  const nights = Number.isInteger(data?.profile?.nightsHeld) && data.profile.nightsHeld >= 0 ? data.profile.nightsHeld : 0;
  return { refuge: name, nights, savedAt: Number.isFinite(data?.savedAt) ? data.savedAt : null };
}

// « Jouer ici » sans refuge, « Rentrer au refuge » à 1 500 m ou moins du refuge, « Partir en expédition ici » au-delà.
// Sous la ligne du refuge, ce que ce choix veut dire pour lui : loin, on peut y déménager sur place ; tout près, on
// repart de sa porte, et l'on change de refuge en jeu (le menu ne le déplace pas). Deux lignes au plus : « Rentrer au
// refuge » reste à l'écran sur un téléphone de 360 × 740. (Appelée dès le chargement, avant les constantes plus bas.)
function updatePlayLabel(place) {
  $('play').disabled = !place;
  const home = homeLatLon();
  const d = home && place ? geoDistance(home, place) : null;
  const base = d === null ? 'Jouer ici' : d <= HOME_RADIUS ? 'Rentrer au refuge' : 'Partir en expédition ici';
  let label = city ? city.playLabel(base, place) : base;
  // Quitté dans un autre bâtiment que le refuge : le bouton ne promet pas la porte du refuge.
  if (label === 'Rentrer au refuge' && resumesInside(d)) label = 'Reprendre ma partie';
  const span = $('play-label');
  if (span && span.textContent !== label) {
    span.textContent = label;
    icons.setIcon($('play-icon'), label === 'Rentrer au refuge' ? 'refuge' : 'jouer');
  }
  renderSavedLine(place);
  const note = $('save-move');
  if (!note) return;
  const how = 'en jeu, fouille un autre bâtiment puis «\u00a0Déménager ici\u00a0».';
  const text = d === null ? '' : d > HOME_RADIUS ? 'Sur place, fouille un bâtiment puis «\u00a0Déménager ici\u00a0» pour y installer ton refuge.'
    : d > 50 ? `À moins de 1,5 km, tu repars de ton refuge. Pour en changer : ${how}` : `Pour changer de refuge : ${how}`;
  note.textContent = text;
  note.hidden = !text;
}

// Menu : libellé de « Jouer », repères du refuge et du sac perdu sur la carte, ligne de la sauvegarde.
function syncMenu() {
  city?.syncMenu();
  updatePlayLabel(picker.getPlace());
  const b = save.base;
  picker.setHome(b ? { lat: b.lat, lon: b.lon, label: [kindLabel(b.kind), b.place?.name].filter(Boolean).join(' · ') } : null);
  picker.setBag(save.dropBag ? { lat: save.dropBag.lat, lon: save.dropBag.lon } : null);
  renderSaveLine();
  renderOnlineMenu();
  renderShareMenu();
}

// « Ton refuge : Habitation · Lyon · 3 ouvertures », bouton « Voir mon refuge », message de la sauvegarde.
function renderSaveLine() {
  const line = $('save-line');
  if (!line) return;
  const b = save.base;
  line.hidden = !b;
  $('menu').classList.toggle('has-base', !!b);
  if (b) {
    const n = b.openings.length;
    $('save-text').textContent = `Ton refuge : ${[kindLabel(b.kind), b.place?.name, `${n} ouverture${n > 1 ? 's' : ''}`].filter(Boolean).join(' · ')}`;
  }
  // Caisse d'un déménagement (ou d'un refuge disparu) : rappelée ici, avec sa distance au refuge.
  const oc = save.orphanChest, n = countOf(oc?.chest);
  const crate = $('save-crate');
  crate.textContent = !n ? '' : b ? `Caisse de ${n} objet${n > 1 ? 's' : ''} devant ton ancien refuge, à ${distanceText(geoDistance(b, oc))} du nouveau.`
    : `Caisse de ${n} objet${n > 1 ? 's' : ''} là où était ton refuge.`;
  crate.hidden = !n;
  renderSavedLine();
  const note = $('save-note');
  const text = saveStore.readOnly || saveStore.reason ? [saveStore.reason ?? '', otherTab() ? otherPageLine() : ''].filter(Boolean).join(' ') : '';
  note.textContent = text;
  note.hidden = !text;
  $('save-take').hidden = !otherTab();
}

// « Partie sauvegardée à 14 h 55. » au retour au menu ; avec « Tu reprends dans le bâtiment où tu as quitté » quand la partie y reprendra
// (refuge à 1 500 m ou moins du lieu choisi, comme « Rentrer au refuge »).
function renderSavedLine(place) {
  const el = $('save-ok');
  if (!el) return;
  // Appelée de renderSaveLine, parfois avant que le sélecteur de lieu existe.
  if (place === undefined) { try { place = picker.getPlace(); } catch { place = null; } }
  const home = homeLatLon();
  const d = home && place ? geoDistance(home, place) : null;
  el.textContent = savedAt ? savedLine(savedAt, resumesInside(d)) : '';
  el.hidden = !savedAt;
}

// La partie reprendra dans le bâtiment où l'on a quitté : `d` = distance du refuge au lieu choisi (null : pas de refuge ou de lieu).
function resumesInside(d) {
  return !!save.where?.in && !save.where.inside && d !== null && d <= HOME_RADIUS;
}

// ---------- Rendu ----------
// Minuteur du chargement qui traîne (setLoading) : déclaré avant le premier appel possible, l'échec de la 3D juste en dessous.
let stuckTimer = null;
const STUCK_MS = 45000;
const canvas = $('view');
let renderer;
try {
  renderer = createRenderer(canvas, { lowPower });
} catch (err) {
  setLoading('Ton navigateur ne peut pas afficher la 3D (WebGL absent ou désactivé). Essaie Chrome, Firefox, Safari ou Edge à jour.');
  $('loading').classList.add('fatal');
  window.__earthlife = { error: err };
  throw err;
}
// Rendu logiciel (pas de carte graphique : SwiftShader, llvmpipe) : chaque pixel coûte cher, le sol garde les couleurs de
// sa texture sans le détail calculé (chunks.js, GROUND_DETAILS). ?sol=fin, simple ou plat choisit le détail.
const softRender = (() => {
  try {
    const gl = renderer.getContext();
    let name = String(gl.getParameter(gl.RENDERER) ?? '');
    if (/^webkit webgl$/i.test(name)) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      if (ext) name = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '');
    }
    return /swiftshader|llvmpipe|softpipe|basic render/i.test(name);
  } catch { return false; }
})();
const groundDetail = GROUND_DETAILS.includes(params.get('sol')) ? params.get('sol') : softRender ? 'plat' : lowPower ? 'simple' : 'fin';
// ?rues=avant : sol des rues d'avant le soin (bords nets, coins arrondis, lignes, bouches d'égout), pour comparer à l'écran et au chrono.
setRuesDetail(params.get('rues') !== 'avant');
setBati(params.get('bati'), lowPower); // ?bati=base|simple|fin : détail des bâtiments (matières, toits), 'base' = comme avant
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(48, 1, 0.5, 2000); // champ : FOV_TOP, plus large en vue basse
// Caméra isométrique, comme Project Zomboid, Dysmantle ou HumanitZ ; sa distance (zoom) et son tangage plancher : ZOOM
// de src/view.js.
const CAM = { pitch: 1.0, minPitch: 0.6, maxPitch: 1.35, steep: 1.3 };
// Champ vertical de la vue de dessus (°) et rayon de la découpe des murs (m, scene.js) : la vue basse les change (camera-basse.js).
const FOV_TOP = 48, CUT_RADIUS = 5.5;
const SEARCH_TIME = 2.2;
const BUILDING_LABELS = { house: 'Habitation', retail: 'Commerce', commercial: 'Bureaux', industrial: 'Entrepôt', school: 'École', station: 'Gare', pharmacy: 'Pharmacie', clinic: 'Clinique', hospital: 'Hôpital', supermarket: 'Supermarché', convenience: 'Épicerie', fuel: 'Station-service', hardware: 'Quincaillerie', police: 'Commissariat', fire_station: 'Caserne de pompiers' };
const atmosphere = createAtmosphere(scene, { lowPower });
// Sons fabriqués dans le navigateur (son.js) : le contexte audio ne naît qu'au premier geste du joueur ; le réglage « Sons » est gardé à part de la partie.
const son = createSon({ lowPower, storage: localStore });
if (SOUND_AUTOSTART) son.attach(window);
const input = createInput(canvas, {
  stickBase: $('stick-base'), stickKnob: $('stick-knob'), attackButton: $('attack'), runButton: $('run'), searchButton: $('search'),
  action2Button: $('action2'), useButtons: [...document.querySelectorAll('#inventory .chip[data-use]')], autoRun: true,
  gasButton: $('pedal-gas'), brakeButton: $('pedal-brake'),
  zoomIn: $('zoom-in'), zoomOut: $('zoom-out'), viewToggle: $('view-toggle'), wheelTargets: [$('mapbox')],
});
// Zoom gardé d'une partie et d'une visite à l'autre, hors de la sauvegarde (src/view.js) ; écrit 800 ms après le
// dernier changement.
const viewStorage = (() => { try { return window.localStorage; } catch { return null; } })();
const viewPrefs = readViewPrefs(viewStorage);
// ?vue=basse ou ?vue=dessus : la vue de cette visite (essais), gardée ensuite comme un choix du bouton.
if (params.get('vue') === 'basse' || params.get('vue') === 'dessus') viewPrefs.mode = params.get('vue');
let viewPrefsTimer = 0;
// Flèches sur le bord de l'écran vers les zombies hors du champ, en vue basse (src/flancs.js).
const flancs = createFlancs($('flancs'), { max: BASSE.flancs.max });
// Noms des rues et des lieux dans la scène (src/noms-view.js, noms-choix.js) ; ?noms=0 les retire.
const nomsOn = params.get('noms') !== '0';
const noms = createNoms(nomsOn ? $('noms') : null, { max: lowPower ? 4 : 6 });
const nomsPoint = new THREE.Vector3(), nomsXY = { x: 0, y: 0 };
let nomsList = [], nomsKeys = new Set(), nomsWait = 0, nomsAvoid = [], nomsAvoidAt = 0;
// Éléments de l'interface que les noms laissent libres (rectangles relus une fois par seconde).
const NOMS_AVOID = ['leftcol', 'vitals', 'inventory', 'topbuttons', 'objective', 'mapbox', 'toast', 'run', 'attack', 'search', 'action2', 'stick-base', 'wheel', 'pedal-brake', 'pedal-gas', 'gesture-toggle'];
function nomsAvoidRects() {
  const out = [];
  for (const id of NOMS_AVOID) {
    const el = $(id);
    if (!el) continue;
    const q = el.getBoundingClientRect();
    if (q.width > 8 && q.height > 8) out.push({ l: q.left, t: q.top, r: q.right, b: q.bottom });
  }
  return out;
}
// Aspect effectif de la vue (tiroir ouvert : décalée, un côté va plus loin), pour le zoom et le brouillard ; vue donnée
// au brouillard à chaque image (le même objet, sans allocation).
let viewAspect = 1;
const fogView = { dist: ZOOM.base, pitch: CAM.pitch, aspect: 1, radius: ZOOM.radius, covered: ZOOM.radius };

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  frameView();
}
// Tiroir du refuge ouvert (ordinateur, téléphone large à l'horizontale) : le HUD se range à sa gauche (CSS), et la vue
// 3D se centre sur la même zone (caméra décalée), pour que le refuge ne passe pas sous le tiroir.
function frameView() {
  const w = window.innerWidth, h = window.innerHeight;
  const zone = document.getElementById('hud').getBoundingClientRect().width;
  const shift = zone > 0 && zone < w - 1 ? (w - zone) / 2 : 0;
  if (shift) camera.setViewOffset(w, h, shift, 0, w, h);
  else if (camera.view?.enabled) camera.clearViewOffset();
  viewAspect = effectiveAspect(w / Math.max(1, h), shift, w);
}
window.addEventListener('resize', resize);
if (typeof ResizeObserver === 'function') new ResizeObserver(() => frameView()).observe(document.getElementById('hud'));
resize();

// Effets (éclair et étincelles du tir, sang séché projeté, poussière, buée, fumée du refuge) : un seul maillage de particules.
const effectsView = createEffectsView(scene, { lowPower });
// Joueur et zombies : silhouettes animées, créées une fois et réutilisées d'une partie à l'autre.
const characters = createCharacters({ lowPower, effects: effectsView.fx });
// Maillages du joueur (contour et corps) : masqués quand il est au refuge.
const playerMeshes = characters.root.children.slice(0, 2);
// Décor démontable (arbres, voitures, bancs) et refuge (ouvertures, drapeau, sac perdu, leurre) : un jeu par page.
const propsView = createPropsView(scene, { lowPower });
// Petits décors de la nature (buissons, rochers, touffes d'herbe) : sans collision ni démontage.
const floreView = createFloreView(scene, { lowPower });
const baseView = createBaseView(scene);
// Habitants sauvés devant la porte du refuge : créé au premier habitant (habitants-view.js).
let habitantsView = null;
// Tir : l'arme en main, l'éclair et la trace de la balle (un jeu par page).
const tirView = createTirView(scene, { effects: effectsView.fx });
// Intérieur des bâtiments : la vue (maillages créés à « Entrer », défaits à la sortie) et ses règles dans la partie.
const interiorView = createInteriorView(scene, { dark: INTERIOR_DARK });
const interior = createInteriorGame({
  view: interiorView, enabled: INTERIOR_ON, save, maxAge: LIMITS.searchedMs, searchTime: SEARCH_TIME,
  // Sortie : le conseil du refuge qui attendait la fin de la fouille (« Déménager ici ») se dit dehors, devant la porte.
  onEnter: lodge,
  onClose: (s, it) => {
    unlodge(s, it);
    if (s.claimAfter === it.b.id && !s.refuge.inside && session === s) {
      s.claimAfter = null;
      claimHint(s, it.b, it.index);
    }
  },
  // Sortie à pied d'un bâtiment : la partie est sauvegardée, avec un avis discret.
  onExit: (s) => { if (session === s) saveNow('sortie'); },
});
// Trajets entre stations : bouton devant une station, carte des destinations, trajet chronométré, arrivée sur le quai.
const ride = createRideGame({
  current: () => session, showCard: (...a) => showCard(...a), toast: (...a) => toast(...a), saveStore: { markDirty: () => saveStore.markDirty() },
  prefetch: PREFETCH_RADIUS, overlay: createRideOverlay(document),
});
// Voitures et carburant : réparer ou siphonner une voiture garée, ta voiture (plein, flèche), trajet en voiture vers une autre ville.
const cars = createCarGame({
  current: () => session, save, saveStore: { markDirty: () => saveStore.markDirty(), flush: (why) => saveStore.flush(why) },
  showCard: (...a) => showCard(...a), toast: (...a) => toast(...a), propsView, online, overlay: createRideOverlay(document),
  addLoot, lootNotes: (res) => lootNotes(res), gainSkill: (...a) => gainSkill(...a), craftXp,
  arrive: (place, arrival, season) => arriveByCar(place, arrival, season), openMap: (args) => driveMap.open(args), tripCities: () => city.tripCities(),
  touch: () => isTouch(),
  // Zombies renversés au volant : comptés comme des coups portés (profil, Combat).
  runOver: (s, { hits, kills }) => {
    if (kills) {
      save.profile.kills += kills;
      toast(kills > 1 ? `${kills} zombies renversés` : 'Zombie renversé', 1.2);
    }
    gainSkill(s, 'combat', hits * GAIN.hit + kills * GAIN.kill);
  },
});
// Vivre de la campagne : cueillir ce qui est mûr, puiser au puits ou à la berge, pêcher (le feu de camp et la cuisine sont au refuge).
const campagne = createCampagne({
  save, saveStore: { markDirty: () => saveStore.markDirty() }, toast: (...a) => toast(...a), floreView,
  openFinds: (...a) => openFinds(...a), addLoot, lootNotes: (res) => lootNotes(res), isGone: (id) => dismantledGone(id),
  sound: (name, opts) => son.play(name, opts),
});
// Carte de conduite (#drive) : le cercle de portée, un point à toucher, « Partir ».
const driveMap = createDriveMap({ root: $('drive'), cities: CITIES, onGo: (out) => { if (session) goDrive(session, out); } });

// « Partir » sur la carte de conduite. En saison, le trajet change de ville : la commune du point est recensée et le joueur lit ce que cela lui coûte
// avant de partir (jeu en pause) ; le serveur ne bouge qu'à l'arrivée.
async function goDrive(s, out) {
  if (!s.city?.season) { cars.start(s, out); return; }
  if (starting) return;
  starting = true;
  s.holdStep = true; // le jeu attend, mais la position reste partagée (la pause du menu la coupe : la liaison s'éteindrait au bout de 12 s de silence)
  let plan = null;
  try {
    plan = await city.planTrip(out.place);
  } catch (err) {
    console.warn('Préparation du trajet', err);
    toast('La ville d\'arrivée n\'a pas pu être préparée', 4, 'danger');
  } finally {
    starting = false;
    s.holdStep = false;
    setLoading(null);
  }
  if (plan && session === s) cars.start(s, { ...out, season: plan });
}
// HUD, panneau du refuge (tiroir ou feuille basse) et cartes de jeu (#card).
const hud = createHud({ $, input });
const card = createCard($('card'));
let cardInfo = null; // { blocking, escape, onButton } de la carte affichée
// Fenêtre « Trouvé » : le jeu y est en pause ; les notifications qui arrivent pendant qu'elle est ouverte attendent sa fermeture.
const finds = createFinds($('finds'), { onChange: () => saveStore.markDirty(), onDress: () => openDressing(session) });
// Fenêtre « Habillement » (habillement.js, touche H ou bouton du sac) : comme « Trouvé », le jeu y est en pause.
const dressing = createDressing($('dressing'), { onChange: () => saveStore.markDirty(), onBag: () => toggleBag(session) });
let findsToasts = [];
const panel = createRefugePanel(document.body, { onAction: (action, arg) => onPanelAction(action, arg), onStats: () => showStats() });
// Téléphone, en portrait ou à l'horizontale : panneau ouvert, « Sortir » et « Dormir » sont en pied de panneau.
const phoneLayout = window.matchMedia('(max-width: 759px), (max-height: 500px) and (orientation: landscape)');
// Feuille basse du refuge (téléphone, tablette en portrait) : elle porte déjà Dormir, Sortir et Missions.
const sheetLayout = window.matchMedia('(max-width: 759px), (max-height: 500px) and (orientation: landscape), (min-width: 760px) and (max-width: 1023px) and (orientation: portrait)');
// Carte des environs (src/minimap.js) : dans le coin du HUD, avec les boutons de zoom ; temps par image (debug.perf).
const minimap = createMinimap({
  hud: $('hud'), box: $('mapbox'), button: $('minimap'), canvas: $('minimap-canvas'), zoomBtns: document.querySelector('#mapbox .zoom-btns'),
  lowPower, phoneLayout,
});
const mapSamples = [];
// Ce que montre la carte, lu par minimap.render seulement quand elle va dessiner (rien quand elle est masquée).
const mapSource = () => mapInfo(session);
// HUD figé (debug.freezeHud) : les tests forcent ses états (toast, bandeaux, actions) le temps d'une mesure.
let hudFrozen = false;
// Champ de la caméra : une horde n'apparaît jamais à l'écran.
const frustum = new THREE.Frustum();
const anchorAt = new THREE.Vector3();
let anchorShown = 0;
const frustumMatrix = new THREE.Matrix4();
const probe = new THREE.Sphere(new THREE.Vector3(), 1.2);
const beaconNormal = [0, 1, 0];

// Jeu en ligne lancé une fois input, HUD et cartes créés (le premier état arrive tout de suite).
online.start();
// Compte : son interface s'abonne avant le lancement (note « Partie du compte reprise. » au premier état).
if (account !== NULL_ACCOUNT) {
  accountUi = createAccountUi({ $, account, online, saveStore, showCard, hideCard, toast, setLoading, describeSave,
    download: downloadText });
  account.start();
}
onOnlineStatus();

$('play').addEventListener('click', () => startGame(picker.getPlace()));
// Au menu la boucle de jeu ne lit pas les touches : Échap ferme tout de même la carte du niveau (« Annuler »).
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('menu').classList.contains('hidden') && card.isOpen() && cardInfo?.blocking) pressCard(cardInfo.escape);
});
$('quit').addEventListener('click', () => toMenu());
$('refuge-open').addEventListener('click', () => { if (session?.refuge.inside) openPanel(session); });
$('bag-open').addEventListener('click', () => toggleBag(session));
$('save-home').addEventListener('click', () => {
  if (save.base) picker.setPlace(homePlace(), { fly: true });
});
$('save-take').addEventListener('click', () => takeOver());
$('save-warn').addEventListener('click', () => { if (otherTab()) showTakeOverCard(); });
$('save-export').addEventListener('click', () => exportSave());
$('save-import').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', (e) => importSave(e.target));
// Téléphone en portrait (index.html) : la puce de la météo ouvre la fiche des conditions et des effets à la place du bouton
// Effets, la puce de l'objectif ouvre la fiche de la quête (texte, compteurs, fiche du bâtiment). Ailleurs, ces deux
// panneaux ne reçoivent pas le toucher (pointer-events). Une seule fiche à la fois ; elle se referme d'un toucher ailleurs.
// À chaque nouvel objectif la quête s'entrouvre quelques secondes (puce repliée, son texte ne se voit plus) ; ce coup d'œil
// ne se referme pas au premier toucher du joystick, seulement au bout du délai ou d'un toucher sur la puce.
const phonePortrait = window.matchMedia('(max-width: 759px) and (orientation: portrait), (max-width: 759px) and (min-height: 501px)');
const QUEST_PEEK_MS = 6000;
let questPeek = 0;
function setQuestOpen(open, peek = false) {
  clearTimeout(questPeek);
  questPeek = peek && open ? setTimeout(() => setQuestOpen(false), QUEST_PEEK_MS) : 0;
  $('quest').setAttribute('aria-expanded', String($('quest').classList.toggle('open', open)));
}
function setModsOpen(open) {
  document.body.classList.toggle('show-mods', open);
  $('mods-toggle').setAttribute('aria-expanded', String(open));
  if (open && phonePortrait.matches) setQuestOpen(false);
}
$('mods-toggle').addEventListener('click', () => setModsOpen(!document.body.classList.contains('show-mods')));
// Bouton « Sons » : coupe ou remet tous les sons ; le choix reste sur l'appareil, à part de la partie (réglage « earthlife.son »).
function syncSoundButton() {
  const on = son.on;
  const b = $('sound-toggle');
  b.setAttribute('aria-pressed', String(on));
  b.setAttribute('aria-label', on ? 'Couper les sons' : 'Remettre les sons');
  b.querySelector('.small-text').textContent = on ? 'Sons' : 'Muet';
  icons.setIcon(b.querySelector('.small-icon'), on ? 'son' : 'son-coupe');
  // Téléphone en portrait : le même réglage, en ligne de la fiche du lieu (index.html).
  const row = $('sound-row');
  row.setAttribute('aria-pressed', String(on));
  row.querySelector('.sound-row-text').textContent = on ? 'Sons activés' : 'Sons coupés';
  icons.setIcon(row.querySelector('.small-icon'), on ? 'son' : 'son-coupe');
}
$('sound-toggle').hidden = !son.available; // navigateur sans Web Audio : pas de bouton
$('sound-row').hidden = !son.available;
$('sound-toggle').addEventListener('click', () => { son.toggle(); syncSoundButton(); });
$('sound-row').addEventListener('click', (e) => { e.stopPropagation(); son.toggle(); syncSoundButton(); }); // sans refermer la fiche
son.onChange?.(syncSoundButton);
syncSoundButton();
$('conditions').addEventListener('click', () => $('mods-toggle').click());
$('quest').addEventListener('click', () => {
  const open = !$('quest').classList.contains('open');
  setQuestOpen(open);
  if (open && phonePortrait.matches) setModsOpen(false);
});
// Puce de la ville (habitants sauvés / zombies restants) : ouvre ou ferme la même fiche que l'objectif (compteurs et pâtés).
$('city-chip').addEventListener('click', () => { if (phonePortrait.matches) $('quest').click(); });
$('city-chip').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('city-chip').click(); } });
document.addEventListener('pointerdown', (e) => {
  if (!phonePortrait.matches || e.target.closest?.('#quest, #conditions, #city-chip')) return;
  if (!questPeek && $('quest').classList.contains('open')) setQuestOpen(false);
  if (document.body.classList.contains('show-mods')) setModsOpen(false);
}, true);
// Nouvel objectif : bandeau « Objectif mis à jour », et sur téléphone en portrait la fiche de la quête un instant.
function announceObjective() {
  hud.showObjective();
  if (phonePortrait.matches && !document.body.classList.contains('show-mods')) setQuestOpen(true, true);
}
// Bloc en ligne du menu (annexe A).
$('online-toggle')?.addEventListener('change', (e) => {
  online.choose(e.target.checked);
  setOnlineNote('');
  renderOnlineMenu();
});
$('online-rename')?.addEventListener('click', () => renameOnline());
$('share-game')?.addEventListener('click', () => shareGame());
$('share-invite')?.addEventListener('click', () => inviteHere());
$('friends-open')?.addEventListener('click', () => showFriends());
$('online-mute')?.addEventListener('click', () => {
  online.setMuted(!online.muted());
  renderOnlineMenu();
});
$('online-data')?.addEventListener('click', () => showMyData());
$('online-erase')?.addEventListener('click', () => askErase());
$('zones-open')?.addEventListener('click', () => showZones());
// Échap sur une carte ouverte par-dessus le menu (en partie, handleUiKeys s'en charge).
window.addEventListener('keydown', (e) => {
  if (e.code !== 'Escape' || menuEl.classList.contains('hidden') || !card.isOpen()) return;
  if (cardInfo?.blocking) pressCard(cardInfo.escape);
  else hideCard();
});
// Après « Reprendre ici » en partie : le drapeau de session est lu une seule fois. Partie libre : sans lieu retenu, retour au
// menu. Partie de saison : relancée au même niveau, la ville vient du serveur (pas de lieu à retenir).
const resumeAfterTakeOver = (() => {
  try {
    const v = sessionStorage.getItem(RESUME_KEY);
    sessionStorage.removeItem(RESUME_KEY);
    return decodeResume(v, LEVEL_KEYS);
  } catch {
    return null;
  }
})();
// Pourquoi la page a rechargé toute seule (handOver) : lu une seule fois, dit sur une carte quand la partie est relancée.
const relaunchCause = (() => {
  try {
    const v = sessionStorage.getItem(RELAUNCH_KEY);
    sessionStorage.removeItem(RELAUNCH_KEY);
    return decodeRelaunch(v);
  } catch {
    return null;
  }
})();
const saidRelaunch = () => sayRelaunch(relaunchCause);
if (params.get('autostart') === '1') startGame(picker.getPlace() ?? placeFromCity(CITIES[0])).then(saidRelaunch);
else if (resumeAfterTakeOver?.season) { city.useSlot(resumeAfterTakeOver.slot); startGame(picker.getPlace() ?? null, { season: resumeAfterTakeOver.season }).then(saidRelaunch); }
else if (resumeAfterTakeOver && picker.getPlace()) startGame(picker.getPlace()).then(saidRelaunch);
else picker.show();

// Sauvegarde à la sortie d'un bâtiment : un avis court (« Partie sauvegardée »), une fois toutes les 8 s au plus ; rien si la page ne peut
// pas écrire (partie ouverte ailleurs : la carte l'explique).
function saveNow(why) {
  const r = saveStore.flush(why);
  if (r?.ok && performance.now() - savedToastAt > 8000) {
    savedToastAt = performance.now();
    toast('Partie sauvegardée', 1.6);
  }
}
function toMenu() {
  hideCard();
  closeFinds();
  panel.close();
  minimap.close();
  $('hud').classList.add('hidden');
  $('menu').classList.remove('hidden');
  son.silence();
  if (session) {
    session.paused = true;
    if (session.action) cancelAction(session);
    const saved = saveStore.flush('menu');
    savedAt = saved?.ok ? Date.now() : null;
  }
  // Saison : les zombies empruntés à la ville commune lui sont rendus, l'abonnement se ferme.
  city.onMenu(session);
  // Au menu, le personnage n'est plus visible des autres ; la connexion reste (surnom, compte du monde).
  online.leave();
  othersView?.clear();
  input.closeWheel();
  syncMenu();
  picker.show();
  // Compte : reprise différée (jamais en partie) ou carte de conflit en attente.
  accountUi?.atMenu();
}

// Lieu du refuge, pour le menu (« Voir mon refuge » y recentre la carte) et le réveil après une mort en expédition.
function homePlace() {
  const b = save.base;
  return { lat: b.lat, lon: b.lon, name: b.place?.name ?? kindLabel(b.kind), area: b.place?.area ?? '' };
}

// « Exporter ma partie » : une carte rappelle d'abord ce que contient le fichier (section 6.6), puis
// téléchargement de earthlife-sauvegarde-AAAA-MM-JJ.json.
function exportSave() {
  showCard(exportCard(), (id) => { if (id === 'export') downloadSave(); }, { escape: 'cancel' });
}

function downloadSave() {
  downloadText(exportFileName(Date.now()), saveStore.exportText());
}

// Fichier JSON téléchargé (partie, version d'une carte de conflit, données du compte).
function downloadText(name, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// « Importer une partie » : le fichier est validé et écrit, puis la page recharge ; sinon le motif s'affiche.
async function importSave(field) {
  const file = field.files?.[0];
  field.value = '';
  if (!file) return;
  const note = $('import-note');
  let res;
  try {
    res = saveStore.importText(await file.text());
  } catch {
    res = { ok: false, error: 'Fichier illisible' };
  }
  if (res.ok) { reloadClean(); return; }
  note.textContent = res.error || 'Import impossible';
  note.hidden = false;
}

// Écran de chargement : étape en cours, étapes passées cochées au-dessus, conseil de survie tiré au hasard.
// `notice` : message bref par-dessus le menu (lieu inaccessible), sans jauge ni conseil.
function setLoading(text, { notice = false } = {}) {
  const box = $('loading');
  const fresh = notice || ['hidden', 'fatal', 'notice'].some((c) => box.classList.contains(c));
  box.classList.remove('fatal');
  box.classList.toggle('notice', notice);
  box.classList.toggle('hidden', !text);
  // Chaque étape a 45 s : au-delà, le message dit laquelle traîne et propose de recharger (loadStuck).
  clearTimeout(stuckTimer);
  $('loading-stuck').hidden = true;
  if (!text) return;
  if (!notice) stuckTimer = setTimeout(() => loadStuck(`Cette étape dure plus longtemps que d'habitude («\u00a0${text.replace(/…$/, '')}\u00a0»). Tu peux attendre, ou recharger la page : ta partie est gardée et tu reviens au menu.`), STUCK_MS);
  const steps = $('loading-steps');
  const previous = $('loading-text').textContent;
  if (fresh) {
    steps.replaceChildren();
    $('loading-tip').textContent = survivalTip();
  } else if (previous && previous !== text) {
    const li = document.createElement('li');
    li.innerHTML = icons.icon('succes');
    li.append(previous.replace(/…$/, ''));
    steps.append(li);
    while (steps.children.length > 4) steps.firstElementChild.remove();
  }
  $('loading-text').textContent = text;
}

// Chargement qui traîne ou qui échoue : le message dit l'étape (et la cause), le bouton recharge la page, qui revient au menu.
// Aucune attente réseau du chargement ne dépasse 25 s : 45 s sur une étape (STUCK_MS), c'est une panne, jamais un écran sans fin.
$('loading-stuck-reload').addEventListener('click', () => location.reload());
function loadStuck(text) {
  const box = $('loading');
  if (['hidden', 'notice', 'fatal'].some((c) => box.classList.contains(c))) return;
  $('loading-stuck-text').textContent = text;
  $('loading-stuck').hidden = false;
}
// Une erreur pendant le lancement d'une partie (startGame) : elle est lue à l'écran, plus seulement dans la console.
function loadFailed(err) {
  console.error('Lancement de la partie en échec', err);
  clearTimeout(stuckTimer);
  const step = $('loading-text').textContent.replace(/…$/, '');
  const why = String(err?.message ?? err ?? '').replace(/\s+/g, ' ').slice(0, 160);
  loadStuck(`Le chargement s'est arrêté à l'étape «\u00a0${step}\u00a0»${why ? ` : ${why}` : ''}. Ta partie est gardée : recharge la page pour revenir au menu.`);
}

// Conseils affichés pendant le chargement (tous vérifiés dans les règles du jeu).
function survivalTip() {
  const tips = [
    'La nuit, les zombies sont plus nombreux et plus rapides : reste sur tes gardes.',
    'Fouiller fait du bruit : regarde autour de toi avant de commencer.',
    'Sous la pluie, tes pas sont couverts : c’est le moment de traverser.',
    'Trempé et dans le vent, tu perds ta chaleur bien plus vite : mets-toi à l’abri.',
    'Courir vide ton endurance : gardes-en pour fuir.',
    'Une pharmacie donne des médicaments, un supermarché de quoi manger.',
    'Pendant un orage, chaque éclair te révèle aux zombies du coin : bouge aussitôt.',
    'Le costaud encaisse cinq coups de batte : contourne-le plutôt que de l’affronter.',
  ];
  return tips[Math.floor(Math.random() * tips.length)];
}

async function withTimeout(promiseFactory, ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try { return await promiseFactory(ctrl.signal); } finally { clearTimeout(timer); }
}

async function loadWeather(at) {
  try {
    return await withTimeout((signal) => fetchWeather(at.lat, at.lon, { signal }), 12000);
  } catch (err) {
    console.warn('Météo indisponible', err);
    return { ...forcedWeather('clear', {}), label: 'météo réelle indisponible', source: 'unavailable', temperature: 15, feelsLike: 15 };
  }
}

const samePlace = (a, b) => a && b && Math.abs(a.lat - b.lat) < 1e-6 && Math.abs(a.lon - b.lon) < 1e-6;

// Un seul chemin pour lancer ou reprendre une partie (3.8). Origine : le centre du refuge si le lieu choisi en est
// à 1 500 m ou moins, sinon le lieu choisi (expédition). Le monde est gardé si l'origine ne change pas et si la météo
// a moins de 15 min ; le personnage n'est jamais remis à neuf. spawn : 'place' (départ ou reprise) ou 'refuge'
// (réveil au refuge après une mort en expédition).
// `why` : le motif d'une relance en partie (réveil au refuge, commune voisine) ; sans lui, une relance en partie est inexplicable
// et la carte « Partie relancée » le dit (relance.js).
async function startGame(place, { spawn = 'place', confirmed = false, season = null, dest = null, why = null } = {}) {
  if ((!place && !season) || starting) return;
  const unexplained = !why && !!session?.player && $('menu').classList.contains('hidden')
    ? { why: 'Le jeu a relancé la partie sans raison connue.', detail: callerOf(new Error().stack) } : null;
  if (unexplained) console.warn('[relance] relance en partie sans motif', unexplained.detail);
  starting = true;
  try {
    // Page restée au menu pendant qu'une autre écrivait : on relit la partie avant de jouer (sinon cette page jouerait en
    // lecture seule, sans sauvegarde).
    if (saveStore.refresh()) syncMenu();
    // Le jeu seul a sa propre partie : un personnage de saison qui tenait la racine est mis de côté.
    if (!season) enterSlot(0);
    // Quelle partie ? Libre (comme avant), ta ville en cours, ou une ville à commencer (commune, recensement, niveau) ;
    // null : le joueur annule, on reste où l'on est (menu ou partie).
    const plan = await city.prepareLaunch(place, { spawn, confirmed, season, dest });
    if (!plan) { setLoading(null); return; }
    // Saison : le départ est celui de la saison (dernier refuge, ou ville commune), pas le lieu choisi au menu.
    if (plan.kind === 'season') place = plan.place;
    // Premier passage en ligne : la carte « Jouer à plusieurs » avant le départ, jamais pendant une partie.
    if (spawn === 'place' && onlineOn) await onlineChoice();
    await launch(place, spawn, plan);
    sayRelaunch(unexplained);
  } catch (err) {
    loadFailed(err);
  } finally {
    starting = false;
  }
}

// « Partie relancée » : la cause d'une relance que le joueur n'a pas demandée, sur une carte qui reste à l'écran (capture possible) ;
// la même ligne va à la console ([relance]). Rien si la partie n'a pas démarré ou si une autre carte attend déjà.
function sayRelaunch(info) {
  if (!info) return;
  try { console.info('[relance]', JSON.stringify({ ...info, now: Date.now() })); } catch { /* trace seulement */ }
  if (!session?.player || $('hud').classList.contains('hidden') || cardInfo?.blocking) return;
  showCard({ title: 'Partie relancée', tone: 'warn', lines: relaunchLines(info), buttons: [{ id: 'ok', label: 'Continuer', primary: true }] }, null, { escape: 'ok' });
}

async function launch(place, spawn, plan = { kind: 'free', place }, arrival = null) {
  picker.hide();
  readZones();
  $('menu').classList.add('hidden');
  const home = homeLatLon();
  // Une ville neuve ailleurs que chez soi : on y joue d'abord comme en expédition, la maison tirée y déménage le refuge.
  const atHome = !((plan.kind === 'new' && !plan.adopt) || (plan.kind === 'season' && plan.first)) && !!home && geoDistance(home, place) <= HOME_RADIUS;
  const origin = atHome ? home : { lat: place.lat, lon: place.lon };
  // À 1 500 m ou moins, on repart de la porte du refuge : le HUD (et le nom d'un refuge installé ensuite) donne le lieu
  // du refuge, pas celui du point choisi à côté.
  if (atHome && save.base) place = homePlace();
  const old = session;
  if (!arrival && old && city.canReuse(old, plan) && samePlace(old.origin, origin) && old.store.source === 'tiles' && Date.now() - old.weatherAt < WEATHER_REFRESH_MS) {
    old.place = place;
    if (old.ended || spawn === 'refuge') await wakeUp(old);
    else {
      // Comme au lancement : à la porte du refuge (dedans si on y était), sinon au départ de la session ; zombies
      // retirés, sauf pendant une vague (elle continue).
      cancelAction(old);
      const door = old.home ? old.refuge.openingsWorld()[0] : null;
      // Revenu du menu dans un autre bâtiment que le refuge : on y reste, l'intérieur rouvert, au lieu de repartir de la porte du refuge.
      const stay = door && !old.refuge.inside && old.interior?.entered ? { id: old.interior.b.id, x: old.player.x, z: old.player.z } : null;
      if (stay) await resumeInside(old, stay, { x: door.ax, z: door.az }, { keepZombies: !!old.refuge.wave });
      else await placePlayer(old, door ? { x: door.ax, z: door.az } : old.start, { keepZombies: !!old.refuge.wave });
      old.player.hidden = old.refuge.inside;
      if (old.refuge.inside) openPanel(old);
    }
    // Mort en expédition : le réveil a chargé le monde du refuge.
    if (session !== old) return;
    old.paused = false;
    $('hud').classList.remove('hidden');
    applyConditions();
    saveStore.markDirty();
    // Reprise au même endroit (sans buildSession) : de nouveau visible des autres.
    onlineEnter(old);
    city.afterLaunch(old);
    return;
  }
  disposeSession();
  setLoading(`Chargement de ${place.name}…`);
  const weatherPromise = loadWeather(origin);

  // Le monde réel arrive par tuiles d'environ 1,7 km ; on attend seulement celles qui touchent le quartier de départ.
  const store = createWorldStore(origin, { relief: reliefRequested() });
  const grid = createChunkedGrid(store.chunkSize);
  grid.terrain = store.terrain; // hauteur du sol hors des morceaux construits (groundAt, collision.js)
  const loader = createTileLoader(store, { onTile: (key, info) => onTile(key, info) });
  setLoading('Téléchargement des rues réelles…');
  loader.ensureAround(0, 0, QUEST_RADIUS);
  const near = await loader.settled(0, 0, VIEW_RADIUS + 50, 25000);
  if (!near.includes('ready')) {
    console.warn('Tuiles OpenFreeMap injoignables, ville générée', near);
    loader.dispose();
    useProceduralWorld(store);
  } else if (!save.base) {
    // Les lieux plus loin servent aux missions ; une partie qui a déjà un refuge ne les attend pas.
    setLoading('Repérage des lieux du quartier…');
    await loader.settled(0, 0, QUEST_RADIUS, 6000);
  }
  // Relief : tout ou rien au départ. Les tuiles d'altitude du quartier sont arrivées avec les rues (settled) : la référence
  // est l'altitude à l'origine ; sinon le relief est coupé pour toute la partie et le sol est plat.
  if (store.terrain && store.source === 'tiles') {
    const R = VIEW_RADIUS + 50;
    if (!store.terrain.settle(-R, -R, R, R)) console.warn('Altitude du relief indisponible, sol plat', store.terrain.info());
  }
  setLoading('Construction du quartier en 3D…');
  await nextFrame();
  // Saison du lieu (vrai mois de l'appareil, ou ?mois=) : baies, champignons et légumes pas mûrs ne sont pas dessinés (campagne.js).
  worldSeason = saisonDe(store.proj.toLatLon(0, 0).lat, dateDuMois(params.get('mois')) ?? new Date());
  // Même mois pour les cultures des champs, les vergers et les balles de paille (champs.js) ; ?vivant=0 : l'ancien décor, balles toute l'année.
  const mois = moisDe(store.proj.toLatLon(0, 0).lat, dateDuMois(params.get('mois')) ?? new Date());
  floreView.setMois(mois);
  floreView.setHidden((kind, id) => (kind === 'baie' || kind === 'champi' || kind === 'legume') ? (!plantMure(kind, id, worldSeason) || dismantledGone(id)) : (VIVANT_ON && kind === 'balle' && !balleVisible(id, mois)));
  const chunks = createChunkManager({
    scene, store, grid, lowPower, groundDetail, mois, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), proj: store.proj,
    // Démontages : les siens (sauvegarde, 72 h), et ceux des autres survivants en ligne (72 h).
    propsView, floreView, isGone: (id) => localGone(id) || online.isGone(id),
  });
  chunks.buildAll(0, 0);
  // Départ sur la terre ferme, hors des cours intérieures fermées.
  const start = nearestOpen(grid, 0, 0, 100, 1.2) ?? nearestFree(grid, 0, 0, 100, 1.2) ?? nearestFree(grid, 0, 0, 100);
  if (!start) {
    chunks.dispose();
    loader.dispose();
    setLoading(null);
    toMenu();
    setLoading('Ce point est dans l’eau ou inaccessible : choisis un endroit sur la terre ferme.', { notice: true });
    setTimeout(() => setLoading(null), 3500);
    return;
  }
  setLoading('Lecture de la météo réelle…');
  const liveWeather = await weatherPromise;
  // Ville de secours : le refuge (géographique) n'y est pas ; on y joue comme en expédition, sans porte où se poser.
  buildSession(place, origin, atHome && store.source === 'tiles', store, grid, loader, chunks, start, liveWeather);
  const s = session;
  s.saison = worldSeason;
  restoreCharacter(s);
  // Ville à sauver : pâtés, habitants et zombies de la commune, maison tirée au hasard (refuge) pour une ville neuve.
  await city.attach(s, plan);
  // Au refuge : départ à la porte (dedans si on l'avait quitté dedans).
  const door = s.home ? s.refuge.openingsWorld()[0] : null;
  if (door) await placePlayer(s, { x: door.ax, z: door.az });
  // Quitté dans un autre bâtiment que le refuge : la partie reprend dedans (sauf réveil après une mort ou retour demandé au refuge).
  const back = door && !s.ended && spawn !== 'refuge' && !s.refuge.inside
    ? buildingResume(save.where, (la, lo) => s.store.proj.toLocal(la, lo), { x: door.ax, z: door.az }) : null;
  if (back) await resumeInside(s, back, { x: door.ax, z: door.az });
  s.player.hidden = s.refuge.inside;
  // Arrivée en voiture : elle est garée au bord de la route la plus proche, le moteur s'entend (conduite.js).
  if (arrival) arrival(s);
  cars.sync(s, 0, true);
  if (firstLaunch) {
    firstLaunch = false;
    afterLoad(s);
  }
  homeChecks(s, near.every((st) => st === 'ready'));
  setLoading(null);
  $('hud').classList.remove('hidden');
  if (s.ended || spawn === 'refuge') await wakeUp(s, { quiet: true });
  else if (s.refuge.inside) openPanel(s);
  // Mort en expédition : le réveil a rechargé le monde du refuge, cette partie-ci n'existe plus.
  if (session !== s) return;
  // Jeu en ligne : départ ou nouveau lieu (la ville de secours le suspend).
  onlineEnter(s);
  // Première écriture : cet onglet prend la main sur la sauvegarde (sans effet en lecture seule : la carte l'explique).
  saveStore.markDirty();
  if (otherTab()) showTakeOverCard();
  city.afterLaunch(s);
  if (save.base && !s.home && store.source === 'tiles') {
    const km = (geoDistance(home, origin) / 1000).toFixed(1).replace('.', ',');
    // La consigne pour y déménager est dans la pastille de quête : le toast tient en 2 lignes à l'horizontale.
    toast(`Expédition : ton refuge est à ${km} km (flèche bleue)`, 5);
  }
  if (store.source === 'procedural' || liveWeather.source === 'unavailable') {
    toast('Données en direct injoignables depuis ce lien : ville générée ou météo par défaut', 6);
  } else if (store.buildings.length < 30) {
    toast('Peu de bâtiments cartographiés ici : explore les environs', 5);
  }
  if (serverNotice) {
    serverNotice = false;
    toast('?server= ignoré : seule la machine locale (127.0.0.1, localhost) est acceptée', 6, 'danger');
  }
}

// Arrivée d'un trajet en voiture : le nouveau monde du lieu choisi, comme une visite en partie libre (pas de carte « Commencer cette
// ville » qui couperait le trajet). Si le chargement échoue, ta voiture et son essence restent où ils étaient. En saison (`season` : la
// préparation de goDrive), le serveur ouvre la ville d'arrivée ou y entre à ce moment-là ; refusé, le jeu revient au menu, la ville du joueur
// n'ayant pas changé (rend faux : le trajet n'a pas eu lieu).
async function arriveByCar(place, arrival, season = null) {
  if (starting) return false;
  starting = true;
  try {
    saveStore.flush('trajet'); // le monde suivant relit les besoins et l'équipement dans la sauvegarde
    let plan = { kind: 'free', place };
    if (season) {
      plan = await city.landTrip(season);
      if (!plan) { setLoading(null); toMenu(); return false; }
      place = plan.place;
    }
    await launch(place, 'place', plan, arrival);
    return true;
  } catch (err) {
    loadFailed(err);
    return false;
  } finally {
    starting = false;
  }
}

// Pose le joueur à un point : tuiles et morceaux de monde autour, zombies retirés (gardés au réveil au refuge,
// pour ne pas effacer une vague en cours : le joueur y est caché).
async function placePlayer(s, spot, { keepZombies = false } = {}) {
  interior.close(s, { instant: true });
  s.loader.ensureAround(spot.x, spot.z, PREFETCH_RADIUS);
  await s.loader.settled(spot.x, spot.z, VIEW_RADIUS + 50, 8000);
  s.chunks.buildAll(spot.x, spot.z);
  if (!keepZombies) s.director.zombies.length = 0;
  Object.assign(s.player, { x: spot.x, z: spot.z, vx: 0, vz: 0 });
}

// Reprise dans un bâtiment (sauvegarde ou retour du menu) : le monde autour du point, l'intérieur rouvert, le joueur posé où il était.
// Sans plan (intérieurs coupés, bâtiment devenu le refuge ou introuvable) : repli au point `fallback` (la porte du refuge).
async function resumeInside(s, at, fallback, { keepZombies = false } = {}) {
  await placePlayer(s, { x: at.x, z: at.z }, { keepZombies });
  const index = s.store.buildings.findIndex((b) => b.id === at.id);
  if (index >= 0 && interior.open(s, index)) return true;
  await placePlayer(s, fallback, { keepZombies });
  return false;
}

// Personnage repris de la sauvegarde : besoins, sac (le même objet que save.survivor.bag), arme et vêtement.
// Mort pas encore réveillée (santé 0) : il se réveillera au lancement.
function restoreCharacter(s) {
  const sv = save.survivor;
  sv.bag ??= {};
  s.player = createPlayer(s.start);
  s.survivor = createSurvivor();
  Object.assign(s.survivor, { food: sv.food, water: sv.water, bodyTemp: sv.bodyTemp, wet: sv.wet, fatigue: sv.fatigue, pack: sv.pack ?? null, wear: { ...sv.wear } });
  for (const slot of GEAR_SLOTS) s.survivor[slot] = sv[slot] ?? null;
  s.survivor.inventory = sv.bag;
  s.survivor.weapon = { key: sv.weapon?.key ?? 'batte', uses: sv.weapon?.uses ?? null };
  s.player.health = Math.min(100, sv.health);
  s.ended = sv.health <= 0;
  s.paused = false;
  s.quest = null;
  // Sans refuge, la première mission est d'en trouver un ; dans la ville de secours (pas de refuge possible, ni
  // de « Missions » au refuge), une livraison comme avant.
  const tiles = s.store.source === 'tiles';
  s.goal = save.base || !tiles ? null : refugeQuest();
  if (!tiles) {
    s.quest = planDelivery(s.store.pois, s.start);
    s.quest.killsAtStart = 0;
  }
  // Fouilles de la ville de secours : ses identifiants ne sont pas géographiques, ils restent en mémoire.
  s.searchedLocal = new Set();
  s.roomsLocal = new Map(); // intérieurs : bâtiment → rangs des pièces fouillées (ville de secours)
  s.interior = null; // intérieur ouvert (interieur-jeu.js)
  s.doorSeen = new Set();
  s.claimAfter = null;
  // Conseils de fin de fouille : « Déménager ici » une fois par partie, un refus une fois par bâtiment ; le conseil
  // attend que le butin ait été lu (hintLater).
  s.moveHinted = false;
  s.refusedHints = new Set();
  s.hintLater = null;
  s.menu = { primary: null, secondary: null, why: '' };
  s.action = null;
  s.deathCause = null;
  s.startedAt = performance.now();
  s.cameraYaw = Math.PI / 4;
  s.player.yaw = s.cameraYaw;
  renderConditions();
}

// Recopie l'état vivant de la partie dans la sauvegarde, juste avant chaque écriture (beforeWrite de save.js).
function copyLive(sv) {
  const s = session;
  if (!s?.player || !s.survivor) return;
  const p = s.player, v = s.survivor;
  const dead = s.ended && p.health <= 0;
  Object.assign(sv.survivor, {
    health: dead ? 0 : Math.max(1, Math.round(Math.min(100, p.health) * 10) / 10),
    food: v.food, water: v.water, bodyTemp: v.bodyTemp, wet: v.wet, fatigue: v.fatigue,
    bag: v.inventory, weapon: { ...v.weapon }, pack: v.pack ?? null, wear: { ...v.wear },
  });
  for (const slot of GEAR_SLOTS) sv.survivor[slot] = v[slot] ?? null;
  const ll = playerLatLon(s);
  const where = { lat: ll.lat, lon: ll.lon, at: Date.now(), inside: !!s.refuge?.inside };
  // Dans un autre bâtiment que le refuge (intérieur ouvert, joueur entré) : la reprise se fait dedans (reprise-batiment.js).
  if (s.interior?.entered && !where.inside) where.in = s.interior.b.id;
  sv.where = where;
}

// Premier lancement de la page : récupération hors ligne de la fatigue, message de la sauvegarde.
function afterLoad(s) {
  if (['ok', 'prev', 'import'].includes(saveStore.status) && Number.isFinite(save.where?.at)) {
    offlineRecovery(s.survivor, (Date.now() - save.where.at) / 3600000, !!save.where.inside);
  }
  if (saveStore.reason) toast(saveStore.reason, 6, 'danger');
}

// Refuge disparu (tuiles prêtes autour de lui) et siège d'absence (carte « Pendant ton absence », rôdeurs autour du
// refuge) : une fois par page, à la première session au refuge. Une expédition ou la ville de secours les reportent
// au retour au refuge : les rôdeurs annoncés sont alors bien posés.
function homeChecks(s, nearReady) {
  const r = s.refuge;
  if (!homePending || (r.base && !s.home)) return;
  homePending = false;
  if (r.base && nearReady) {
    const gone = r.vanishCheck();
    if (gone.gone) {
      online.refuge(null);
      s.player.hidden = false;
      s.goal = refugeQuest();
      renderConditions();
      toast(gone.msg, 6, 'danger');
      saveStore.flush('refuge');
    }
  }
  const away = r.absence(Date.now());
  if (away.nights > 0) {
    for (const spot of away.prowlers) s.director.spawnAt(spot.x, spot.z, 'errant');
    showCard({ title: 'Pendant ton absence', tone: 'warn', lines: away.lines, buttons: [{ id: 'see', label: 'Voir mon refuge', primary: true }] },
      () => { if (session === s && r.inside) openPanel(s); }, { escape: 'see' });
    saveStore.flush('absence');
  }
}

// Réveil après une mort (ou au lancement d'une partie sauvegardée morte) : santé 50, faim et soif à 40 au moins,
// fatigue +10. Avec un refuge : dedans (bouclier de 8 s à la sortie) ; en expédition, le monde du refuge est
// rechargé. Sans refuge, ou dans la ville de secours (le refuge n'y est pas) : au point de départ de la session.
// `quiet` : sans toast.
async function wakeUp(s, { quiet = false } = {}) {
  const p = s.player;
  const r = s.refuge;
  if (r.base && !s.home && s.store.source === 'tiles') {
    // Expédition : le réveil se fait au refuge, dans son propre monde (la mort est déjà sauvegardée).
    saveStore.flush('mort');
    starting = false;
    await startGame(homePlace(), { spawn: 'refuge', why: 'réveil au refuge' });
    return;
  }
  p.health = 50;
  p.hurt = 0;
  wakeAfterDeath(s.survivor);
  s.respawnedAt = Date.now();
  if (r.base && s.home) {
    const door = r.openingsWorld()[0];
    await placePlayer(s, { x: door.ax, z: door.az }, { keepZombies: true });
    r.wakeInside(p);
    openPanel(s);
  } else {
    await placePlayer(s, s.start);
    p.shield = 8;
    // Ville de secours : une nouvelle livraison remplace celle qui a échoué.
    if (s.store.source !== 'tiles' && !s.quest) {
      s.quest = planDelivery(s.store.pois, s.start);
      s.quest.killsAtStart = p.kills;
      renderConditions();
    }
  }
  s.ended = false;
  saveStore.flush('reveil');
  if (!quiet) toast('Tu te réveilles, sonné', 2.5);
}

function onTile(key, info) {
  if (info.state === 'failed') console.warn('Tuile indisponible', key, info.error);
}

// Plusieurs personnages (emplacements.js) : le personnage `slot` (0 : le jeu seul) prend la racine de la partie, l'actif est mis de côté.
// La partie vivante est d'abord écrite dans l'ancien contexte, puis la session est jetée : sa copie vivante reviendrait sinon écraser le
// contexte entrant à la prochaine écriture. `legacy` : le personnage d'avant les personnages reprend la partie d'alors ; `fresh` : il vient
// d'être créé, aucun contexte resté là n'est repris.
function enterSlot(slot, { legacy = false, fresh = false } = {}) {
  if (!isSlot(slot)) return false;
  const same = slotOf(save) === slot;
  if (same && !legacy && !fresh) return true;
  saveStore.flush('personnage');
  disposeSession();
  if (fresh && slot > 0) {
    if (same) switchSlot(save, 0);
    if (save.ctx) delete save.ctx[slot];
  }
  if (legacy) adoptLegacy(save, slot);
  switchSlot(save, slot);
  saveStore.markDirty();
  saveStore.flush('personnage');
  syncMenu();
  return true;
}
// Un personnage abandonné (le serveur a libéré l'emplacement) : son contexte est jeté ; si c'était l'actif, le jeu seul reprend la racine.
function dropSlot(slot) {
  if (!isSlot(slot) || slot === 0) return;
  if (slotOf(save) === slot) enterSlot(0);
  if (save.ctx) delete save.ctx[slot];
  saveStore.markDirty();
  saveStore.flush('personnage');
  syncMenu();
}

function disposeSession() {
  if (!session) return;
  ride.abort(session);
  cars.abort(session);
  cars.drop();
  interior.close(session, { instant: true });
  // Les plans gardés sont dans le repère de ce monde : le suivant (autre origine) reprendrait des coordonnées périmées.
  clearPlanCache();
  othersView?.clear();
  habitantsView?.clear();
  panel.close();
  closeFinds();
  baseView.setLure(null);
  tirView.clear();
  effectsView.clear();
  session.chunks.dispose();
  session.loader.dispose();
  baseView.setGround(null);
  scene.remove(session.root);
  // Balise propre à la partie : géométries et matériaux rendus au GPU (les personnages, eux, sont réutilisés).
  session.beacon.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  // Carte des environs : l'ancien monde et ses caches sont lâchés pendant le chargement du suivant.
  minimap.reset(null);
  city.detach(session);
  $('city-meta').hidden = true;
  $('city-chip').hidden = true;
  session = null;
}

function buildSession(place, origin, home, store, grid, loader, chunks, start, liveWeather) {
  const root = new THREE.Group();
  // Joueur, zombies, ombres de contact et anneau d'impact : quelques maillages instanciés partagés (characters.js).
  root.add(characters.root);
  const beacon = makeBeacon(0xffc23d);
  root.add(beacon);
  scene.add(root);
  // Zombies, champ de distances de la horde et refuge (règles) : un jeu par monde chargé.
  const director = createZombieDirector(grid);
  const field = createFlowField(grid);
  const refuge = createRefuge({ save, consumables: CONSUMABLE_KEYS });
  refuge.attach({ store, grid, proj: store.proj, director, field, reachableFrom });
  // Expédition : le refuge est loin, on n'y est pas.
  if (!home) refuge.inside = false;
  hud.reset();
  minimap.reset(store);
  // Relief : le refuge, le sac, la caisse et le leurre sont posés sur le sol (groundAt) ; sans relief, à y = 0.
  baseView.setGround(store.terrain?.enabled ? (x, z) => groundAt(grid, x, z) : null);
  atmosphere.setRelief(!!store.terrain?.enabled);

  session = {
    place, origin, home, store, grid, loader, chunks, root, liveWeather, start, director, field, refuge,
    player: null, quest: null, goal: null, mods: null, weather: null, beacon,
    cameraYaw: Math.PI / 4, cameraPitch: CAM.pitch, paused: false, ended: false,
    // Zoom : distance voulue et distance amortie (m), rayon construit, rayon sans trou (brut et lissé pour le
    // brouillard), plafonds de l'alerte et de la vague puis du bord du monde, distance visée ; vue plafonnée ('horde',
    // 'bord' ou '') et distance vue, en distance voulue dehors.
    zoomWant: clampZoom(viewPrefs.zoom, lowPower), cameraDist: clampZoom(viewPrefs.zoom, lowPower),
    viewRadius: ZOOM.radius, covered: ZOOM.radius, coveredFog: ZOOM.radius, zoomCap: Infinity, edgeCap: Infinity,
    zoomGoal: clampZoom(viewPrefs.zoom, lowPower), zoomLimited: '', zoomSeen: clampZoom(viewPrefs.zoom, lowPower),
    // Vue basse (camera-basse.js) : choix du joueur ('dessus' ou 'basse'), part de la vue basse (0 à 1), distance et tangage voulus,
    // perche (m au sol), temps depuis que le pouce droit a touché la caméra.
    viewMode: viewPrefs.mode, lowK: viewPrefs.mode === 'basse' ? 1 : 0, lowDist: clampBasseDist(viewPrefs.dist ?? NaN, lowPower),
    lowPitch: clampBassePitch(viewPrefs.pitch ?? NaN), boomH: 0, lookIdle: 9, lowSteer: false,
    isNight: false, nextPrefetch: 0, actionMul: 1, respawnedAt: null, lastPanel: 0,
    // Compétences (skills.js) : durées de fouille et de fabrication à multiplier, saison jouée (null hors saison).
    searchMul: 1, craftMul: 1, seasonId: null,
    // Jeu à plusieurs : zone privée du moment, drapeaux à relire, « à terre » jusqu'à, survivants de l'image.
    zone: null, flagsDirty: true, downUntil: 0, othersNow: [], aroundShown: 0, ring: null, takenSeen: new Set(),
    sessionStart: Date.now(), weatherAt: liveWeather.fetchedAt ?? Date.now(),
    nextWeatherCheck: performance.now() + (liveWeather.source === 'live' ? WEATHER_REFRESH_MS : WEATHER_RETRY_MS),
  };
  // Autres survivants : module chargé à la première partie en ligne (rien en solo).
  if (onlineOn) ensureOthersView();
  syncZoomButtons(session);
  syncViewButton(session);
  atmosphere.state.onLightning = () => {
    if (!session?.player) return;
    session.director.alertAll(session.player, 60);
    son.lightning();
    toast('Un éclair te révèle aux zombies !', 2, 'danger');
  };
  applyConditions();
  // Shaders compilés pendant l'écran de chargement plutôt qu'à la première image de jeu (à-coup sur mobile).
  renderer.compile(scene, camera);
}

// Position géographique du joueur (la météo et le soleil suivent ses déplacements).
function playerLatLon(s) {
  return s.player ? s.store.proj.toLatLon(s.player.x, s.player.z) : s.place;
}

// ?soleil=altitude,azimut (degrés) impose le soleil pour une visite : aube, soir, soleil bas (captures, essais).
const FORCED_SUN = (() => {
  const [altitude, azimuth] = (params.get('soleil') ?? '').split(',').map(Number);
  return Number.isFinite(altitude) && Number.isFinite(azimuth) ? { altitude: Math.max(-90, Math.min(90, altitude)), azimuth: ((azimuth % 360) + 360) % 360 } : null;
})();

function currentSun() {
  if (FORCED_SUN) return { ...FORCED_SUN };
  const t = $('time-mode').value;
  if (t === 'day') return { altitude: 50, azimuth: 180 };
  if (t === 'night') return { altitude: -30, azimuth: 0 };
  const at = playerLatLon(session);
  return sunPosition(new Date(), at.lat, at.lon);
}

function applyConditions() {
  const mode = $('weather-mode').value;
  const weather = mode === 'live' ? session.liveWeather : forcedWeather(mode, session.liveWeather);
  const sun = currentSun();
  session.weather = weather;
  session.sun = sun;
  session.isNight = sun.altitude < -4;
  session.mods = gameplayModifiers(weather, session.isNight);
  // Prochain coucher ou lever du soleil réel (« nuit dans 1 h 34 »), relu une fois par minute.
  const at = playerLatLon(session);
  session.dayChange = $('time-mode').value === 'live' ? nextNightChange(Date.now(), at.lat, at.lon) : undefined;
  // Vraie lune et vraies étoiles au lieu du joueur quand l'heure est la vraie ; heure imposée : lune de remplacement.
  atmosphere.setConditions({ weather, sunAltitude: sun.altitude, sunAzimuth: sun.azimuth, at: $('time-mode').value === 'live' && !FORCED_SUN ? at : null });
  session.chunks.setWeather(weather.kind);
  cutaway.night.value = session.isNight ? 1 : sun.altitude < 2 ? 0.5 : 0;
  renderConditions();
}

// ---------- Boucle de jeu ----------
const clock = new THREE.Clock();
const menuEl = $('menu');
const focus = new THREE.Vector3();
// Temps de logique par image, en ms (debug.perf), et part du jeu en ligne (debug.perf().online : syncOnline et
// syncOthers, dont l'affichage des autres survivants, étiquettes et bulles comprises ; scénario O18).
const perfSamples = [];
const onlineSamples = [];
let othersMs = 0;
// Point hors du champ de la caméra (image précédente) : une horde n'apparaît jamais à l'écran.
const offscreen = (x, z) => {
  probe.center.set(x, 1 + (session?.grid ? groundAt(session.grid, x, z) : 0), z); // relief : la sonde suit le sol
  return !frustum.intersectsSphere(probe);
};
renderer.setAnimationLoop(() => {
  const elapsed = clock.getDelta();
  const dt = Math.min(elapsed, 0.05);
  frameNow = Date.now();
  // Écritures regroupées de la sauvegarde (délai de 2 s), même au menu.
  saveStore.tick(elapsed * 1000);
  // Ligne d'état du jeu en ligne au menu (« nouvel essai dans 4 s »), relue deux fois par seconde.
  if (onlineOn && !menuEl.classList.contains('hidden') && frameNow - menuOnlineAt > 500) renderOnlineMenu();
  if (!session) return;
  // Pendant le menu (carte du monde), la scène 3D est cachée : inutile de la dessiner.
  if (!menuEl.classList.contains('hidden')) { input.consume(); flancs.clear(); return; }
  const s = session;
  const inp = input.poll();
  if (s.player) {
    handleUiKeys(s, inp);
    // Zoom hors de step() : il marche aussi pendant une pause ou une carte bloquante.
    applyZoom(s, inp);
  }
  if (s.player && onlineOn) onlineInput(s, inp);
  // Une carte qui attend une réponse (mort, livraison, missions, déménagement, absence) met le jeu en pause.
  const blocked = (card.isOpen() && !!cardInfo?.blocking) || finds.isOpen() || dressing.isOpen();
  if (!s.paused && !s.holdStep && !s.ended && s.player && !blocked) {
    const t0 = performance.now();
    step(s, inp, dt);
    if (DEBUG) {
      perfSamples.push(performance.now() - t0);
      if (perfSamples.length > 600) perfSamples.shift();
    }
  }
  // Position partagée, aussi quand une carte met le jeu en pause ou après une mort (« à terre »).
  const sampled = DEBUG && !!s.player && !s.paused && onlineOn;
  let onlineMs = 0;
  if (s.player && !s.paused && onlineOn) {
    const t1 = performance.now();
    syncOnline(s);
    if (DEBUG) onlineMs = performance.now() - t1;
  }
  input.consume();

  othersMs = 0;
  if (s.player) syncScene(s, dt);
  if (sampled) {
    onlineSamples.push(onlineMs + othersMs);
    if (onlineSamples.length > 600) onlineSamples.shift();
  }
  const at = s.viewAt ?? s.player;
  focus.set(at?.x ?? 0, s.groundY ?? 0, at?.z ?? 0);
  atmosphere.update(dt, focus, s.player?.yaw ?? 0);
  tickVivant(dt, atmosphere.state, scene.background);
  renderer.render(scene, camera);
  atmosphere.endFrame();
  if (s.player && !hudFrozen) hud.render(s, dt, hudInfo(s));
  if (s.player) {
    minimap.render(mapSource, dt);
    if (DEBUG) { mapSamples.push(minimap.timing()); if (mapSamples.length > 600) mapSamples.shift(); }
  }
  // Panneau du refuge relu toutes les 150 ms (PV, nuit, coffre).
  if (panel.isOpen() && performance.now() - s.lastPanel > 150) renderPanel(s);
});

// Touches d'interface : Échap (carte de jeu, puis carte des environs agrandie, puis panneau, puis sortie du refuge),
// Tab (onglet suivant), B (replier, ou rouvrir le panneau au refuge), C (agrandir ou réduire la carte des environs), I (le sac).
function handleUiKeys(s, inp) {
  if (inp.escape) {
    if (dressing.isOpen()) dressing.close();
    else if (finds.isOpen()) finds.close();
    else if (card.isOpen() && cardInfo?.blocking) pressCard(cardInfo.escape);
    else if (card.isOpen()) hideCard();
    else if (minimap.isOpen()) minimap.close();
    else if (panel.isOpen()) panel.close();
    else if (s.refuge.inside && !s.action && !s.ended && !s.paused) runRefuge(s, { id: 'exit', arg: null });
  }
  // Une carte de jeu qui attend une réponse garde la main : la carte des environs ne s'ouvre pas par-dessus.
  if (inp.map && !(card.isOpen() && cardInfo?.blocking) && !finds.isOpen() && !dressing.isOpen()) minimap.toggle();
  if (inp.bag) toggleBag(s);
  if (inp.view) toggleView(s);
  if (inp.dress) toggleDressing(s);
  if (inp.tab) panel.nextTab();
  if (inp.fold) {
    if (panel.isOpen()) panel.toggleFold();
    else if (s.refuge.inside && !s.ended) openPanel(s);
  }
}

// Zoom demandé pendant l'image (molette, touches, boutons, pincement) : distance voulue, bornée à l'appareil et gardée.
// Vue plafonnée (alerte, vague, bord du monde) : reculer ne change rien, s'approcher part de la distance vue.
function applyZoom(s, inp) {
  const delta = inp.cameraZoomDelta;
  if (!delta) return;
  if (s.indoor) { // dans un bâtiment, le zoom ne règle que la vue du bâtiment : la distance gardée dehors ne bouge pas
    const z = Math.min(INTERIOR_CAMERA.zoomMax, Math.max(INTERIOR_CAMERA.zoomMin, (s.interiorZoom ?? 1) * Math.exp(delta)));
    if (z !== (s.interiorZoom ?? 1)) { s.interiorZoom = z; syncZoomButtons(s); }
    return;
  }
  // Vue basse : le zoom change la distance derrière le personnage (aucun plafond de horde ou de bord : la vue basse a son brouillard).
  if (lowActive(s)) {
    const want = clampBasseDist(s.lowDist * Math.exp(delta), lowPower);
    if (want === s.lowDist) return;
    s.lowDist = viewPrefs.dist = want;
    syncZoomButtons(s);
    savePrefsLater();
    return;
  }
  if (delta > 0 && s.zoomLimited) return;
  const from = s.zoomLimited ? Math.min(s.zoomWant, s.zoomSeen) : s.zoomWant;
  const want = clampZoom(from * Math.exp(delta), lowPower);
  if (want === s.zoomWant) return;
  s.zoomWant = want;
  syncZoomButtons(s);
  viewPrefs.zoom = want;
  savePrefsLater();
}

// Réglage de la vue (zoom, vue basse) écrit 800 ms après le dernier changement.
function savePrefsLater() {
  clearTimeout(viewPrefsTimer);
  viewPrefsTimer = setTimeout(() => writeViewPrefs(viewStorage, viewPrefs), 800);
}

// La vue basse (camera-basse.js) est choisie et rien ne la remplace : au refuge et dans un bâtiment ouvert, la caméra reste de dessus
// (le noir de la lampe est un plan posé à hauteur de mur, que seule une vue de dessus montre).
const lowActive = (s) => s.viewMode === 'basse' && !s.refuge.inside && !(INTERIOR_DARK && s.interior?.entered);

// Bouton de la vue (et touche G) : bascule entre la vue de dessus et la vue basse, gardée d'une visite à l'autre.
function toggleView(s) {
  s.viewMode = s.viewMode === 'basse' ? 'dessus' : 'basse';
  viewPrefs.mode = s.viewMode;
  savePrefsLater();
  syncViewButton(s);
  syncZoomButtons(s);
  if (s.viewMode === 'basse' && !lowActive(s)) toast('La vue basse reprend dehors.', 2);
}

function syncViewButton(s) {
  const on = s.viewMode === 'basse';
  const btn = $('view-toggle');
  btn?.setAttribute('aria-pressed', String(on));
  btn?.setAttribute('title', on ? 'Vue de dessus (G)' : 'Vue basse derrière le personnage (G)');
  btn?.setAttribute('aria-label', on ? 'Revenir à la vue de dessus' : 'Vue basse derrière le personnage');
  document.body.classList.toggle('vue-basse', on);
}

// Boutons − et + : estompés en butée (aria-disabled, ils gardent le focus) ; − aussi quand la vue est plafonnée, avec la
// raison dans son titre pendant l'alerte et la vague.
function syncZoomButtons(s) {
  const zoomIn = $('zoom-in'), zoomOut = $('zoom-out');
  if (s.indoor) {
    const z = s.interiorZoom ?? 1;
    zoomIn?.setAttribute('aria-disabled', String(z <= INTERIOR_CAMERA.zoomMin + 1e-6));
    zoomOut?.setAttribute('aria-disabled', String(z >= INTERIOR_CAMERA.zoomMax - 1e-6));
    zoomOut?.setAttribute('title', 'Dézoomer (−)');
    return;
  }
  if (lowActive(s)) {
    zoomIn?.setAttribute('aria-disabled', String(s.lowDist <= BASSE.dist.min + 1e-6));
    zoomOut?.setAttribute('aria-disabled', String(s.lowDist >= (lowPower ? BASSE.dist.maxLow : BASSE.dist.max) - 1e-6));
    zoomOut?.setAttribute('title', 'Dézoomer (−)');
    return;
  }
  zoomIn?.setAttribute('aria-disabled', String(s.zoomWant <= ZOOM.min + 1e-6));
  zoomOut?.setAttribute('aria-disabled', String(!!s.zoomLimited || s.zoomWant >= zoomMax(lowPower) - 1e-6));
  zoomOut?.setAttribute('title', s.zoomLimited === 'horde' ? 'Horde en approche : vue limitée' : 'Dézoomer (−)');
}

// Plafonds de la distance (src/view.js) : recalculés seulement quand leurs arguments changent (tangage et aspect
// arrondis à 0,01, sans allocation à chaque image).
function capMemo(fn) {
  const key = { base: NaN, pitch: NaN, aspect: NaN, limit: NaN };
  let value = Infinity;
  return (base, pitch, limit = 0) => {
    const p = Math.round(pitch * 100), a = Math.round(viewAspect * 100);
    if (key.base !== base || key.pitch !== p || key.aspect !== a || key.limit !== limit) {
      key.base = base; key.pitch = p; key.aspect = a; key.limit = limit;
      value = fn(base, pitch, viewAspect, limit);
    }
    return value;
  };
}
// Alerte et vague : empreinte limitée (la horde apparaît hors écran) ; bord du monde : brouillard qui reste derrière le
// joueur.
const waveCapFor = capMemo((base, pitch, aspect, limit) => waveCap(base, pitch, aspect, lowPower, limit));
const edgeCapFor = capMemo((base, pitch, aspect) => edgeCap(base, pitch, aspect, lowPower));

// Une image de jeu, dans l'ordre de la spec (7.3).
function step(s, inp, dt) {
  const p = s.player, r = s.refuge, sv = s.survivor;
  // Position gardée dans la sauvegarde (reprise au bâtiment où l'on a quitté) : une écriture si le joueur a bougé d'au moins 3 m, au plus
  // toutes les 20 s de jeu. Sans cela, la page fermée en arrière-plan garderait un lieu périmé.
  s.posAt = (s.posAt ?? 0) + dt;
  if (s.posAt >= 20) {
    s.posAt = 0;
    if (!s.posSaved || Math.hypot(p.x - s.posSaved.x, p.z - s.posSaved.z) >= 3) {
      s.posSaved = { x: p.x, z: p.z };
      saveStore.markDirty();
    }
  }
  // 1. Caméra. Dehors, le glissé vertical part du tangage vu (le plancher quand la caméra recule) : pas de course à vide
  // sous le plancher. Au refuge, le tangage voulu est fixé (1,1).
  // Dans un intérieur, la caméra se met d'aplomb sur le plan (quart de tour le plus proche) et ne se manie plus ; à la sortie, elle
  // retrouve le cap d'avant l'entrée, sauf si le joueur l'a tourné entre-temps.
  const topDown = INTERIOR_DARK && !!s.interior?.entered && !r.inside;
  if (topDown) {
    s.yawBefore ??= s.cameraYaw;
    const aim = alignedYaw(s.interior.plan.frame, s.cameraYaw);
    s.cameraYaw = Math.abs(aim - s.cameraYaw) < 0.004 ? aim : approachAngle(s.cameraYaw, aim, 1 - Math.exp(-dt / 0.14));
  } else if (s.yawBefore !== undefined && !inp.cameraYawDelta) {
    s.cameraYaw = approachAngle(s.cameraYaw, s.yawBefore, 1 - Math.exp(-dt / 0.22));
    if (Math.abs(Math.atan2(Math.sin(s.yawBefore - s.cameraYaw), Math.cos(s.yawBefore - s.cameraYaw))) < 0.01) { s.cameraYaw = s.yawBefore; s.yawBefore = undefined; }
  } else {
    s.yawBefore = undefined;
    // Au volant, la caméra ne se manie plus : elle reste derrière la voiture, à l'arrêt comme en route.
    if (s.driving) s.cameraYaw += chaseDelta(s.cameraYaw, s.driving.yaw, dt);
    else s.cameraYaw += inp.cameraYawDelta;
  }
  // Vue basse : le pouce droit tourne la caméra (côté) et la baisse ou la monte (haut-bas) ; au repos, elle revient lentement derrière
  // le personnage qui avance tout droit, ou derrière la voiture au volant.
  const lowOn = lowActive(s) && !topDown;
  s.lookIdle = inp.cameraYawDelta || inp.cameraPitchDelta ? 0 : Math.min(60, s.lookIdle + dt);
  if (lowOn && !s.driving && s.lowK > 0.5 && s.yawBefore === undefined && !p.hidden) {
    s.cameraYaw += recenterDelta({ mx: inp.move.x, my: inp.move.y, speed: Math.hypot(p.vx ?? 0, p.vz ?? 0), idle: s.lookIdle, dt });
  }
  if (inp.cameraPitchDelta && lowOn) {
    s.lowPitch = viewPrefs.pitch = clampBassePitch(s.lowPitch + inp.cameraPitchDelta);
    savePrefsLater();
  } else if (inp.cameraPitchDelta && !topDown) {
    const floor = r.inside ? CAM.minPitch : Math.max(CAM.minPitch, pitchFloor(s.cameraDist, lowPower));
    s.cameraPitch = Math.min(CAM.maxPitch, Math.max(floor, Math.max(s.cameraPitch, floor) + inp.cameraPitchDelta));
  }
  // 2. Besoins vitaux : la température du corps suit la vraie météo ; au refuge, on est au chaud et on se repose.
  const w = s.weather;
  const inside = r.inside;
  const sheltered = inside || buildingNear(s.grid, p.x, p.z, 1.0) !== null;
  // Compétences : fouille et fabrication plus rapides, course moins fatigante (le combat joue à chaque coup).
  const fx = skillEffects(s);
  s.searchMul = fx.searchMul;
  s.craftMul = fx.craftMul;
  const effects = updateSurvivor(sv, {
    feelsLike: w.feelsLike ?? w.temperature, raining: w.kind === 'rain' || w.kind === 'storm', snowing: w.kind === 'snow',
    sheltered, running: p.running && !inside, windKmh: w.windKmh, inside, night: s.isNight,
    refugeWarmth: inside ? refugeWarmth(r.base) : 0,
    climb: inside ? 0 : p.grade ?? 0, // relief : pente de montée lissée (la soif monte plus vite en grimpant)
    runMul: fx.runFatigueMul,
  }, dt);
  s.effects = effects;
  if (effects.damage) {
    p.health = Math.max(0, p.health - effects.damage);
    s.deathCause = effects.hypothermia ? 'Hypothermie : le froid réel a eu raison de toi.' : effects.dehydrated ? 'Déshydratation.' : 'Tu es mort de faim.';
  }
  // Eau de rivière non bouillie : un peu de santé perdu pendant quelques secondes, jamais sous SICK.floor (cela ne tue pas).
  if (effects.sickDamage && p.health > SICK.floor) p.health = Math.max(SICK.floor, p.health - effects.sickDamage);
  // 3. Fatigue : endurance plafonnée, récupération plus lente, pas et actions ralentis quand on est épuisé.
  const tired = fatigueEffects(sv.fatigue);
  p.staminaCap = tired.staminaCap;
  s.actionMul = tired.actionMul;
  const mods = { ...s.mods, moveSpeed: s.mods.moveSpeed * tired.speedMul, staminaRegen: tired.regenMul };
  if (effects.hypothermia) mods.moveSpeed *= 0.85;
  if (effects.hyperthermia) mods.staminaDrain = (mods.staminaDrain ?? 1) * 1.6;
  // 4. Objets du sac (1 à 4) et leurre (5).
  if (inp.use && !asleep(s) && !onTrip(s.action)) useItem(s, inp.use);
  // 5. Monde au fil de la marche : morceaux proches construits (plus loin quand la caméra recule), tuiles suivantes
  // demandées à l'avance ; distance du trou le plus proche, pour le brouillard.
  const built = s.chunks.update(p.x, p.z, { budgetMs: lowPower ? 4 : 6, radius: s.viewRadius });
  s.covered = built.covered;
  s.nextPrefetch -= dt;
  if (s.nextPrefetch <= 0) {
    s.nextPrefetch = 0.5;
    s.loader.ensureAround(p.x, p.z, PREFETCH_RADIUS);
    const waiting = s.chunks.missing(p.x, p.z);
    if (waiting !== s.streaming || s.store.buildings.length !== s.lastBuildingCount) {
      s.streaming = waiting;
      s.lastBuildingCount = s.store.buildings.length;
      renderConditions();
    }
  }
  // Le décor plein se pose après le joueur (morceau construit sous ses pieds, départ ou reprise sur un tronc) : il est dégagé au plus près.
  if (getAt(s.grid, p.x, p.z) === PROP) {
    const out = nearestFit(s.grid, p.x, p.z, PLAYER.radius, { maxD: 4, step: 0.25 });
    if (out) Object.assign(p, { x: out.x, z: out.z, vx: 0, vz: 0 });
  }
  // 6. Déplacement : immobile pendant une action dehors (caché au refuge, le joueur ne bouge pas).
  const before = { x: p.x, z: p.z };
  const still = s.action && (!s.action.inside || onTrip(s.action));
  if (s.driving) {
    cars.drive(s, inp, dt, mods); // au volant (conduite.js) : ni pas, ni course, ni statistique de marche
  } else {
    updatePlayer(p, s.grid, still ? { ...inp, move: { x: 0, y: 0 } } : inp, s.cameraYaw, mods, dt);
    addStep(save.profile, p.x - before.x, p.z - before.z, dt); // « Mes statistiques » : distance à pied et temps de jeu
    if (p.running && !inside) {
      const run = Math.hypot(p.x - before.x, p.z - before.z); // même règle que addStep : un saut (réveil, replacement) ne compte pas
      if (run > 0 && run <= MAX_STEP_M) gainSkill(s, 'course', run * GAIN.runPerM);
    }
  }
  // Intérieur ouvert : sortie détectée, toit effacé ou rendu, lueur du meuble à fouiller.
  const lamp = gearStats(s.survivor).light; // lampe torche portée : elle porte plus loin, dehors la nuit et dans le noir des bâtiments
  interior.update(s, dt, { time: performance.now() / 1000, reduceMotion: characters.reduceMotion.matches, daylight: atmosphere.state.daylight, lamp });
  atmosphere.setLamp(lamp);
  atmosphere.setIndoor(!!s.interior?.entered); // ni pluie, ni neige, ni cône de lampe de nuit sous un toit
  // 7. Boutons E et R.
  updateActions(s, inp, dt, before);
  updateFiche(s, dt);
  // 8. Attaque.
  if (inp.attack && !p.hidden && !s.driving) attack(s);
  // 9. Zombies : ordinaires sous le plafond de 60 (horde comprise), horde guidée par le champ de distances.
  const density = urbanDensity(s.grid, p.x, p.z);
  const desired = Math.max(0, Math.min(targetZombieCount(s.mods, density), 60 - r.hordeAlive()));
  p.guard = gearStats(s.survivor).guard; // part des dégâts de morsure évitée par l'habillement (game.js)
  const events = s.director.update(dt, p, s.mods, {
    isNight: s.isNight, desired, field: s.field, openings: r.directorOpenings(), centre: r.anchor(), steer: interior.steerOf(s), roam: interior.roamOf(s), muffle: LODGE.hearing,
  });
  if (events.some((e) => e.type === 'spotted') && !s.spottedRecently) {
    toast('Repéré !', 1, 'danger');
    s.spottedRecently = 4;
  }
  s.spottedRecently = Math.max(0, (s.spottedRecently ?? 0) - dt);
  const bites = events.filter((e) => e.type === 'bitten');
  if (bites.length) {
    s.lastBite = 3;
    son.play('bite');
    if (s.action && !s.action.inside) cancelAction(s);
    // Chaque morsure encaissée use une pièce de protection ; une pièce brisée est dite tout de suite.
    for (let i = 0; i < bites.length; i++) {
      const broken = wearGuard(s.survivor);
      if (broken) {
        toast(`${ITEMS[broken].name} ${FEMININE_ITEMS.has(broken) ? 'brisée' : 'brisé'}`, 3, 'danger');
        saveStore.markDirty();
      }
    }
  }
  if (events.some((e) => e.type === 'trap')) son.play('trap');
  s.lastBite = Math.max(0, (s.lastBite ?? 0) - dt);
  // 10. Refuge : horloge de nuit, vagues, brèches, pièges, intrusions, soins, réserve.
  const mode = $('time-mode').value;
  handleRefugeEvents(s, r.update(dt, {
    player: p, survivor: sv, isNight: s.isNight, forcedTime: mode === 'live' ? null : mode, weather: w, mods: s.mods,
    now: Date.now(), offscreen, zombieEvents: events, sessionStart: s.sessionStart, respawnedAt: s.respawnedAt,
    bagCap: bagCapacity(sv), ...city.refugeCtx(s),
  }));
  // Ville : zombies prêtés par les pâtés, contre-attaque, nuits, compteurs et fin de ville.
  city.step(s, dt);
  // Sons : météo, vie du lieu, pas, voix des zombies, cœur qui bat (le sol sous les pieds n'est cherché qu'à chaque pas).
  const indoors = inside || !!s.interior?.entered;
  son.update(dt, {
    weather: w, isNight: s.isNight, daylight: atmosphere.state.daylight, density, indoor: indoors, sheltered, asleep: asleep(s),
    health: p.health, maxHealth: PLAYER.maxHealth, yaw: s.cameraYaw, player: s.driving ? { x: p.x, z: p.z, running: false, hidden: true } : p, zombies: s.director.zombies, // au volant : pas de bruit de pas
    wet: w.kind === 'rain' || w.kind === 'storm', fire: inside && !!r.base?.upgrades?.includes('feu'),
    surface: () => surfaceUnder(s.store, p.x, p.z, { indoor: indoors, snowing: w.kind === 'snow', fallback: density < 0.12 ? 'herbe' : 'bitume' }),
  });
  // 11. Champ de distances de la horde, calculé par morceaux.
  if (!s.field.ready) s.field.step(4000);
  // 12. Sac perdu, ramassé en passant ; ta voiture posée sur le sol.
  pickBag(s);
  cars.sync(s, dt);
  // 13. Mission de livraison.
  if (s.quest) {
    snapQuestTargets(s);
    const ev = updateQuest(s.quest, p, dt, { touching: buildingNear(s.grid, p.x, p.z, 1.2) });
    if (ev === 'picked') {
      p.carrying = true;
      toast(`Récupéré : ${s.quest.item}. Direction ${placeWith('', s.quest.dropoff).trim()} !`, 3, 'success');
      renderConditions();
    } else if (ev === 'delivered') finishMission(s, true);
    else if (ev === 'timeout') finishMission(s, false);
  }
  // 14. Mort.
  if (p.health <= 0) {
    onDeath(s);
    return;
  }
  // 15. Météo réelle relue toutes les 15 minutes ; en cas d'échec on garde la dernière connue et on réessaie plus tôt.
  if (performance.now() >= s.nextWeatherCheck && !s.refreshing) {
    s.refreshing = true;
    loadWeather(playerLatLon(s)).then((wx) => {
      const ok = wx.source === 'live';
      s.nextWeatherCheck = performance.now() + (ok ? WEATHER_REFRESH_MS : WEATHER_RETRY_MS);
      if (session !== s || (!ok && s.liveWeather.source === 'live')) return;
      s.liveWeather = wx;
      s.weatherAt = wx.fetchedAt ?? Date.now();
      applyConditions();
    }).finally(() => { s.refreshing = false; });
  }
  if (Math.floor(performance.now() / 60000) !== s.lastSunMinute) {
    s.lastSunMinute = Math.floor(performance.now() / 60000);
    applyConditions();
  }
}

// ---------- Actions (boutons E et R, 5.1 et 5.2) ----------
// Trajet en cours (métro, tram, train ou voiture) : rien d'autre n'est possible, le joueur est caché.
const onTrip = (a) => a?.id === 'ride' || a?.id === 'drive';
// Icône du bouton selon l'action (les objets du décor par leur sorte).
const ACTION_ICONS = {
  search: 'fouiller', room: 'fouiller', door: 'refuge', enter: 'refuge', claim: 'refuge', move: 'refuge', exit: 'fleche', nail: 'marteau', repair: 'marteau',
  plate: 'marteau', trap: 'piege', sleep: 'lune', craft: 'marteau', orphan: 'sac', tree: 'hache', car: 'cle', owncar: 'voiture', leave: 'voiture', carwear: 'cle', carfix: 'cle', siphon: 'bidon', bench: 'cle', nest: 'cle', flag: 'marteau',
  plant: 'feuille', water: 'boire', fish: 'canne',
};
// Libellé du bouton pendant l'action.
const BUSY_LABELS = { nail: 'Clouage…', repair: 'Réparation…', plate: 'Pose de la plaque…', trap: 'Pose du piège…', sleep: 'Tu dors…' };
// En deçà, la flèche de boussole s'estompe (la balise ou le repère 3D prend le relais).
const NEAR_ARROW = 25;

let wheelDeg = 0;
const wheelEl = document.getElementById('wheel');
const isTouch = () => document.body.classList.contains('touch') || !!input.state.touch;
const actionIcon = (a) => (a.id === 'prop' ? ACTION_ICONS[a.arg.kind] : ACTION_ICONS[a.id]) ?? 'fouiller';

// Bâtiment déjà fouillé : moins de 24 h dans la sauvegarde (vraies rues), ou pendant la session (ville de secours,
// dont les identifiants ne sont pas géographiques).
// Un bâtiment à intérieur n'est fouillé qu'une fois toutes ses pièces fouillées (save.js, searchedWhole) ; une fouille d'avant
// les intérieurs vaut tout le bâtiment.
function isSearched(s, b) {
  if (s.store.source !== 'tiles') return s.searchedLocal.has(b.id);
  return searchedWhole(save.searched?.[b.id], Date.now(), LIMITS.searchedMs);
}

// Heure de la fouille d'un bâtiment (ms), true si fouillé pendant cette partie (heure inconnue), null sinon.
function searchedAtOf(s, b) {
  if (!isSearched(s, b)) return null;
  return s.store.source === 'tiles' ? searchOldest(save.searched[b.id]) : true;
}

// Fiche du bâtiment tout près (sous la quête) : mise à jour quatre fois par seconde, texte réécrit seulement s'il change.
function updateFiche(s, dt) {
  s.ficheWait = (s.ficheWait ?? 0) - dt;
  // Au refuge (ou partie finie), la fiche disparaît tout de suite : sur téléphone elle allongerait la quête sous le bandeau de la horde.
  const away = s.refuge.inside || s.ended;
  if (s.ficheWait > 0 && !(away && s.ficheKey)) return;
  s.ficheWait = 0.25;
  const near = away ? null : buildingNear(s.grid, s.player.x, s.player.z, FICHE.reach);
  const b = near === null ? null : s.store.buildings[near];
  const fiche = !b ? null : ficheOf({
    title: buildingTitle(b), home: s.refuge.base?.id === b.id, searchedAt: searchedAtOf(s, b), searchedMs: LIMITS.searchedMs,
    now: Date.now(), zone: city.zoneAt(s, b.cx, b.cz), rooms: interior.roomsOf(s, b), address: addressLabel(b.address),
  });
  const key = fiche ? `${fiche.title}\n${fiche.address ?? ''}\n${fiche.lines.join('\n')}` : '';
  if (key === s.ficheKey) return;
  s.ficheKey = key;
  $('fiche').hidden = !fiche;
  if (!fiche) return;
  $('fiche-title').textContent = fiche.address ? `${fiche.title} · ${fiche.address}` : fiche.title;
  $('fiche-lines').replaceChildren(...fiche.lines.map((t) => { const li = document.createElement('li'); li.textContent = t; return li; }));
}

function markSearched(s, b) {
  if (s.store.source !== 'tiles') s.searchedLocal.add(b.id);
  else save.searched[b.id] = Date.now();
}

// Contexte des règles du refuge (check, apply, textes du panneau).
function refugeCtx(s, more = {}) {
  return { player: s.player, survivor: s.survivor, weather: s.weather, mods: s.mods, now: Date.now(), bagCap: bagCapacity(s.survivor), ...city.refugeCtx(s), ...more };
}

// Maison tirée au hasard dans la ville (refuge installé pour le joueur) : première mission, stockage persistant demandé.
function afterClaim(s) {
  saveStore.persist();
  s.home = true;
  s.goal = city.homeGoal(s);
  renderConditions();
}

// Installation ou déménagement : le bâtiment doit être fouillé ; le lieu choisi nomme le refuge.
function claimCtx(s, index) {
  const b = s.store.buildings[index];
  // taken : refuge partagé d'un autre survivant (le serveur décide, premier arrivé).
  return { searched: b ? isSearched(s, b) : false, place: { name: s.place.name, area: s.place.area ?? '' }, taken: takenBy(s, b) };
}

// Bâtiment déjà refuge d'un autre survivant (en ligne, vraies rues seulement).
function takenBy(s, b) {
  return !!b && s.store.source === 'tiles' && online.foreignRefuge(b.id);
}

// Actions proposées, par ordre de priorité : refuge (sortir, entrer, clouer, réparer), fouille, décor, caisse
// orpheline ; le bouton R vient du refuge (piège, installation, déménagement, sommeil). `why` : pourquoi le bâtiment
// fouillé tout près ne peut pas devenir le refuge (R l'affiche).
function chooseActions(s) {
  const p = s.player, r = s.refuge;
  const touch = isTouch();
  if (s.driving) return { primary: cars.leaveAction(s, touch), secondary: null, why: '' }; // au volant, E descend
  const near = r.inside ? null : buildingNear(s.grid, p.x, p.z, 1.6);
  const building = near === null ? null : s.store.buildings[near];
  const searched = building ? isSearched(s, building) : false;
  const taken = takenBy(s, building);
  // « Déjà le refuge d'un autre survivant » : une fois par bâtiment et par partie.
  if (taken && !s.takenSeen.has(building.id)) {
    s.takenSeen.add(building.id);
    toast(TAKEN_TEXT, 3);
  }
  // Intérieur ouvert : le refuge ne propose ni installation ni déménagement tant qu'on n'est pas ressorti.
  const open = interior.isOpen(s);
  const menu = r.actions(p, { touch, survivor: s.survivor, building: building && !open ? { ...building, index: near } : null, searched, taken });
  let primary = menu.primary;
  // Voitures : « Ta voiture » (E) passe avant la fouille du bâtiment voisin ; réparer ou siphonner une voiture garée prend le bouton R libre.
  const carActs = !r.inside && !open ? cars.actions(s, touch) : { primary: null, secondary: null };
  if (!primary) primary = carActs.primary;
  // Ville à sauver : ouvrir le nid d'un pâté, planter le fanion (avant la fouille du bâtiment voisin).
  if (!primary && !r.inside) primary = city.action(s, touch);
  // Intérieur : « Entrer » à la porte (la fouille se fait pièce par pièce, dedans), puis le meuble de la pièce où l'on est.
  if (!primary && open) primary = interior.roomAction(s, { touch });
  let legacy = !!building;
  if (!primary && building && !open) {
    const plan = interior.planOf(s, building);
    if (plan) {
      legacy = false;
      const d = interior.doorAction(s, building, near, plan, { touch, searched, title: buildingTitle(building) });
      primary = d.primary;
      if (d.hint) toast(d.hint, 3);
    }
  }
  if (open) legacy = false;
  if (!primary && legacy && !searched) {
    const title = buildingTitle(building);
    // Fouillé par un autre survivant depuis moins de 6 h : « · fouillée il y a 12 min » (butin réduit).
    const other = s.store.source === 'tiles' ? online.searchedByOther(building.id) : null;
    const when = other ? ` · fouillée ${searchedLabel(online.serverNow() - other.at)}` : '';
    primary = { id: 'search', arg: near, label: `Fouiller : ${title}${touch ? '' : ' (E)'}${when}`, time: SEARCH_TIME * s.actionMul * s.searchMul, slot: 'primary', title };
  }
  // Dehors, au sol : l'arbre ou la voiture à portée, et ce qui se cueille, se puise ou se pêche (campagne-jeu.js) ; le plus proche prend E,
  // le suivant R s'il est libre.
  let secondary = menu.secondary ?? carActs.secondary;
  if (!primary && !r.inside) {
    const ground = [];
    const prop = s.chunks.propNear(p.x, p.z);
    if (prop) {
      const axe = prop.kind === 'tree' && s.survivor.weapon?.key === 'hache';
      const opts = { axe, mul: s.actionMul };
      ground.push({
        id: 'prop', arg: prop, d: Math.hypot(prop.x - p.x, prop.z - p.z), time: propTime(prop.kind, opts), axe,
        label: (key) => propLabel(prop.kind, { ...opts, key }),
      });
    }
    if (!open) ground.push(...campagne.actions(s));
    ground.sort((a, b) => a.d - b.d);
    const slotted = (g, slot) => g && { ...g, slot, label: g.label(touch ? null : slot === 'primary' ? 'E' : 'R') };
    primary = slotted(ground[0], 'primary');
    if (!secondary) secondary = slotted(ground[1], 'secondary');
  }
  if (!primary && !r.inside) primary = r.orphanAction(p, { touch, survivor: s.survivor });
  // Station à portée : prendre la ligne (carte des destinations).
  if (!primary && !r.inside && !open) primary = ride.action(s, touch);
  return { primary, secondary, why: menu.why ?? '' };
}

// Bouton E (principal) ou R (secondaire) : lance l'action proposée. Une action chronométrée dehors s'interrompt
// si l'on bouge, frappe ou est mordu ; au refuge, rien ne l'interrompt sauf l'alerte (sommeil) ou l'éjection.
function updateActions(s, inp, dt, before) {
  const p = s.player;
  tickHint(s, dt);
  if (!s.action) {
    s.menu = chooseActions(s);
    const pick = inp.interact ? s.menu.primary : inp.action2 ? s.menu.secondary : null;
    if (pick) startAction(s, pick);
    else if (inp.action2 && s.menu.why) toast(s.menu.why, 2.5);
    return;
  }
  const a = s.action;
  if (!a.inside) {
    const moved = Math.hypot(inp.move.x, inp.move.y) > 0.3 || Math.hypot(p.x - before.x, p.z - before.z) > 0.5;
    if (moved || inp.attack) { cancelAction(s); return; }
  }
  // Trajet : le temps passe, puis l'arrivée attend que ses morceaux soient construisables.
  if (a.id === 'ride') {
    a.t += dt;
    if (ride.arrived(s, a, dt)) finishAction(s, a);
    return;
  }
  // Trajet en voiture : la durée passe, puis le nouveau monde se charge (conduite.js).
  if (a.id === 'drive') {
    a.t += dt;
    if (cars.arrived(s, a)) finishAction(s, a);
    return;
  }
  const prev = a.t;
  a.t += dt;
  // Bruit de l'action en cours : frottements pour une fouille ou une cueillette, clapotis pour l'eau, grésillement pour la cuisine,
  // hache ou marteau pour le reste (son-logic.js : actionSound).
  if (a.id !== 'sleep') {
    const sound = actionSound(a, { cooking: a.id === 'craft' && RECIPES[a.arg]?.requires === 'feu' });
    if (Math.floor(a.t / sound.every) !== Math.floor(prev / sound.every)) son.play(sound.name, sound.opts);
  }
  // Fouille et démontage font du bruit : les zombies proches l'entendent, deux fois par seconde.
  if (a.noise && Math.floor(a.t * 2) !== Math.floor(prev * 2)) s.director.alertAll(p, a.noise * s.mods.hearing);
  // Alarme de voiture (1 fois sur 5) : elle part au premier coup de clé.
  if (a.alarm && prev < a.time * 0.2 && a.t >= a.time * 0.2) carAlarm(s, a.arg);
  if (a.t >= a.time) finishAction(s, a);
}

// Démarre une action : fouille, démontage, ou action du refuge (vérifiée d'abord ; immédiate si elle n'a pas de durée).
function startAction(s, a) {
  const r = s.refuge;
  const base = { id: a.id, arg: a.arg, t: 0, slot: a.slot ?? 'primary', inside: r.inside, noise: 0 };
  if (a.id === 'door') {
    son.play('door');
    interior.open(s, a.arg);
    return;
  }
  if (a.id === 'ride') {
    ride.open(s, a.arg);
    return;
  }
  if (a.id === 'owncar') {
    cars.openCar(s);
    return;
  }
  if (a.id === 'leave') {
    cars.leave(s);
    return;
  }
  if (a.id === 'carfix' || a.id === 'carwear' || a.id === 'siphon') {
    const act = cars.begin(s, a, base);
    if (act) s.action = act;
    return;
  }
  if (a.id === 'plant' || a.id === 'water' || a.id === 'fish') {
    const act = campagne.begin(s, a, base);
    if (act) s.action = act;
    return;
  }
  if (a.id === 'room') {
    s.action = { ...base, time: a.time, title: a.title, label: `Fouille… ${a.title}`, icon: 'fouiller', noise: 14 };
    return;
  }
  if (a.id === 'search') {
    s.action = { ...base, time: a.time, title: a.title, label: `Fouille… ${a.title}`, icon: 'fouiller', noise: 14 };
    return;
  }
  if (a.id === 'nest' || a.id === 'flag') {
    const nest = a.id === 'nest';
    s.action = { ...base, time: a.time, label: nest ? 'Ouverture du nid…' : 'Plantation du fanion…', icon: nest ? 'cle' : 'marteau', noise: nest ? 14 : 10 };
    return;
  }
  if (a.id === 'prop') {
    const k = PROP_KINDS[a.arg.kind];
    s.action = {
      ...base, time: a.time, axe: a.axe, label: PROP_TEXTS[a.arg.kind]?.busy ?? 'Démontage…', icon: actionIcon(a),
      noise: k.noise, alarm: !!k.alarm && Math.random() < k.alarm,
    };
    return;
  }
  if (a.id === 'craft') {
    // Fabrication au refuge, ou dehors avec le sac seul (`field`) : la durée de la recette, allongée par la fatigue ; le coût
    // n'est pris qu'à la fin. Dehors, elle s'interrompt si l'on bouge ou frappe, et fait un peu de bruit.
    const field = !!a.field;
    const can = canCraft(a.arg, field ? fieldCtx(s) : craftCtx(s), s.survivor);
    if (!can.ok) { toast(can.why, 2.5); return; }
    s.action = {
      ...base, time: craftTime(a.arg) * s.actionMul * s.craftMul, label: `Fabrication : ${RECIPES[a.arg].name}…`, icon: actionIcon(a),
      field, noise: field ? craftNoise(a.arg) : 0,
    };
    return;
  }
  const c = r.check(a.id, a.arg, refugeCtx(s, a.id === 'claim' || a.id === 'move' ? claimCtx(s, a.arg) : {}));
  if (!c.ok) { toast(c.why, 2.5); return; }
  if (!c.time) { runRefuge(s, a); return; }
  // La fatigue allonge les actions, pas le sommeil.
  const time = c.time * (a.id === 'sleep' ? 1 : s.actionMul);
  s.action = { ...base, time, label: BUSY_LABELS[a.id] ?? a.label, icon: actionIcon(a) };
}

function cancelAction(s) {
  if (s.action?.id === 'ride') ride.abort(s);
  if (s.action?.id === 'drive') cars.abort(s);
  s.action = null;
}

function finishAction(s, a) {
  s.action = null;
  if (a.id === 'ride') ride.finish(s, a);
  else if (a.id === 'drive') cars.land(s, a);
  else if (a.id === 'carfix' || a.id === 'carwear' || a.id === 'siphon') cars.finish(s, a);
  else if (a.id === 'plant' || a.id === 'water' || a.id === 'fish') campagne.finish(s, a);
  else if (a.id === 'search') finishSearch(s, a);
  else if (a.id === 'room') finishRoom(s, a);
  else if (a.id === 'prop') finishProp(s, a);
  else if (a.id === 'nest' || a.id === 'flag') city.runAction(s, a);
  else if (a.id === 'craft') finishCraft(s, a);
  else runRefuge(s, a);
}

// Fabrication terminée : le coût est pris maintenant (le stock a pu changer pendant l'attente), le produit va au coffre.
function finishCraft(s, a) {
  if (!a.field && !s.refuge.base) return;
  const res = craft(a.arg, a.field ? fieldCtx(s) : craftCtx(s), s.survivor);
  toast(res.msg, 2.5, res.ok ? 'success' : '');
  if (res.ok) {
    if (a.arg === 'feu') son.play('ignite');
    gainSkill(s, 'fabrication', craftXp(craftTime(a.arg)));
    saveStore.flush('fabrication');
  }
}

// Butin d'une fouille ou d'un démontage. En jeu normal, la fenêtre « Trouvé » (trouvailles.js) laisse choisir ce qui entre dans le sac,
// ce qui s'équipe et ce qui reste sur place ; le jeu y est en pause et les notifications attendent sa fermeture. Renvoie false quand
// elle n'a pas servi (essais, rien trouvé) : l'appelant ramasse alors comme avant (`pickLoot`).
function openFinds(s, { title, found, kicker = '', sub = '', notes = [] }) {
  if (!FINDS_ON || !countOf(found)) return false;
  return finds.open(s, {
    title, found, kicker, sub, notes,
    onClose: (left) => {
      if (session !== s) return;
      const text = findsLeftText(left);
      if (text) toast(text, 3);
      for (const t of findsToasts.splice(0)) toast(...t);
    },
  });
}

// Bouton « Sac » et touche I : la même fenêtre, sans butin (mode 'bag') : voir le sac et l'équipement, équiper, jeter. Ce qui est jeté
// reste dans la colonne « Jeté » jusqu'à la fermeture (on peut le reprendre), puis il est perdu. Le jeu y est en pause, comme à une
// trouvaille ; un second appui ferme. Fermée pendant le sommeil, une carte qui attend une réponse ou après la mort. Pendant une
// fouille ou un trajet, l'action reprend à la fermeture.
function toggleBag(s) {
  if (finds.isOpen()) {
    if (finds.mode() === 'bag') finds.close();
    return;
  }
  dressing.close(); // du sac à l'habillement et retour : l'un remplace l'autre
  if (!s?.player || s.ended || session !== s || (card.isOpen() && cardInfo?.blocking)) return;
  if (asleep(s)) { toast('Tu dors : tu ne peux rien faire d\'autre', 1.5); return; }
  const online = depot.available();
  finds.open(s, {
    title: 'Mon sac', kicker: 'Inventaire', found: {}, mode: 'bag',
    // Section « Dépôts d'amis » et « Donner à un ami » : seulement avec un compte connecté.
    depot: online ? { snapshot: depot.snapshot(), give: (a) => depot.give(a), act: (a) => depot.act(a) } : null,
    onClose: (left) => {
      if (session !== s) return;
      const text = findsLeftText(left, 'bag');
      if (text) toast(text, 3);
      for (const t of findsToasts.splice(0)) toast(...t);
    },
  });
  if (online) refreshDepot(s);
}

// Sac ouvert : les dons restés sans réponse repartent, puis la liste des amis et la boîte se relisent ; la fenêtre se refait.
async function refreshDepot(s) {
  const mine = () => finds.isOpen() && finds.mode() === 'bag' && session === s;
  await depot.replay();
  if (mine()) finds.setDepot(depot.snapshot());
  await depot.load();
  if (mine()) finds.setDepot(depot.snapshot());
}

// En partie, toutes les 2 minutes (onglet visible, fenêtres du sac fermées) : un dépôt reçu se dit une seule fois, par une ligne en bas
// de l'écran ; rien dans la barre du haut. Les dons restés sans réponse repartent à chaque relève. Essais : ?depotPollMs=3000.
const DEPOT_POLL_MS = DEBUG ? Math.min(120000, Math.max(3000, Number(params.get('depotPollMs')) || 120000)) : 120000;
let depotPollAt = 0;
setInterval(async () => {
  const s = session;
  if (!s?.player || s.ended || s.paused || !depot.available() || document.visibilityState === 'hidden' || !menuEl.classList.contains('hidden')) return;
  if (finds.isOpen() || Date.now() - depotPollAt < DEPOT_POLL_MS) return;
  depotPollAt = Date.now();
  if (saveStore.readOnly) return;
  await depot.replay();
  const fresh = await depot.poll();
  if (fresh.length && session === s) toast('Un ami t\'a laissé des objets : ouvre ton sac.', 4);
}, 5000);

// Touche H et bouton « Habillement » du sac : ce que le survivant porte, et les pièces du sac qu'il peut y mettre. Même règles que le
// sac : jeu en pause, fermée pendant le sommeil, devant une carte qui attend une réponse ou après la mort ; un second appui ferme.
function openDressing(s) {
  if (!s?.player || s.ended || session !== s || (card.isOpen() && cardInfo?.blocking)) return;
  if (asleep(s)) { toast('Tu dors : tu ne peux rien faire d\'autre', 1.5); return; }
  finds.close({ silent: true });
  dressing.open(s, {
    onClose: () => {
      if (session !== s) return;
      for (const t of findsToasts.splice(0)) toast(...t);
    },
  });
}

function toggleDressing(s) {
  if (dressing.isOpen()) dressing.close();
  else openDressing(s);
}

// Fermeture sans rien dire (retour au menu, changement de monde) : les notifications en attente sont abandonnées.
function closeFinds() {
  finds.close({ silent: true });
  dressing.close({ silent: true });
  findsToasts = [];
}

// Ramassage tout seul : tout ce qui tient entre dans le sac, le meilleur équipement est porté d'office, le surplus reste sur place.
function pickLoot(s, title, found, suffix = '') {
  const res = addLoot(s.survivor, found);
  const got = { ...res.stored };
  for (const k of res.equipped) got[k] = (got[k] ?? 0) + 1;
  toast(`${title} : ${countsLabel(got) || 'rien'}${suffix}`, 3, 'loot', got);
  lootNotes(res);
}

// Fouille terminée : plan de l'établi (vraies rues), butin au sac dans la limite de sa place.
function finishSearch(s, a) {
  const b = s.store.buildings[a.arg];
  if (!b) return;
  markSearched(s, b);
  // Fouillé par un autre survivant depuis moins de 6 h : chances × 0,35, 1 objet au plus par ligne (3.2). Sa
  // fouille ne compte pas comme la sienne : isSearched ne change pas.
  const tiles = s.store.source === 'tiles';
  const other = tiles ? online.searchedByOther(b.id) : null;
  const found = rollLoot(b.loot, lootRand, { ...(other ? REDUCED_LOOT : null), draws: city.lootDraws(s) });
  // Ville à sauver : le bâtiment cachait peut-être un habitant, qui rejoint le refuge.
  const hab = city.rescueFrom(s, b);
  // La fenêtre « Trouvé » s'ouvre d'abord : l'embuscade, le plan et le niveau gagné qui suivent attendent sa fermeture (toast).
  const windowed = openFinds(s, { title: a.title, found, sub: other ? 'Un autre survivant est déjà passé : il restait peu de choses' : '', notes: hab ? [HABITANT_TEXT.found(hab.refuge)] : [] });
  ambush(s, b);
  if (tiles && rollPlan(b.loot, save.profile)) toast(PLAN_FOUND_TEXT, 4, 'success');
  if (!windowed) pickLoot(s, a.title, found, other ? ' · il restait peu de choses' : '');
  if (hab && !windowed) toast(HABITANT_TEXT.found(hab.refuge), 3.5, 'success');
  gainSkill(s, 'fouille', GAIN.search); // après le butin : le niveau gagné passe derrière la notification du butin
  if (tiles) online.mark('s', b.id);
  claimHint(s, b, a.arg);
  saveStore.markDirty();
}

// Pièce fouillée dans un intérieur ouvert : butin de la pièce (même total que la fouille entière, réparti), embuscade par la porte
// de la pièce voisine ; le bâtiment est « fouillé » quand toutes ses pièces le sont (plan de l'établi, refuge, autres survivants).
function finishRoom(s, a) {
  const it = s.interior;
  const room = it?.plan.rooms[a.arg];
  if (!room || interior.roomDone(s, it.b, it.plan, room.slot)) return;
  const { b, plan } = it;
  const after = interior.mark(s, b, plan, room.slot);
  interiorView.setDone(a.arg, true);
  const tiles = s.store.source === 'tiles';
  const other = tiles ? online.searchedByOther(b.id) : null;
  const found = rollRoomLoot(plan, a.arg, lootRand, { ...(other ? REDUCED_LOOT : null), draws: city.lootDraws(s) });
  // Ville à sauver : une des pièces du bâtiment cachait peut-être un habitant (la chance de la pièce est celle du bâtiment divisée par ses pièces).
  const hab = city.rescueFrom(s, b, { parts: plan.rooms.length });
  const windowed = openFinds(s, { title: roomTitle(plan, a.arg), found, sub: other ? 'Un autre survivant est déjà passé : il restait peu de choses' : '', notes: hab ? [HABITANT_TEXT.found(hab.refuge)] : [] });
  if (tiles && after.whole && rollPlan(b.loot, save.profile)) toast(PLAN_FOUND_TEXT, 4, 'success');
  if (!windowed) pickLoot(s, roomTitle(plan, a.arg), found, other ? ' · il restait peu de choses' : '');
  if (hab && !windowed) toast(HABITANT_TEXT.found(hab.refuge), 3.5, 'success');
  if (after.whole) {
    if (tiles) online.mark('s', b.id);
    toast('Bâtiment fouillé : toutes les pièces', 2.5, 'success');
    s.claimAfter = b.id;
  }
  gainSkill(s, 'fouille', GAIN.room);
  saveStore.markDirty();
}

// Zombies qui logent dans le bâtiment (interieur.js, LODGE) : le tirage de l'embuscade (embuscade.js) est fait une fois par bâtiment
// et par partie, à l'entrée ; ils sont là dans d'autres pièces quand le joueur passe le seuil et se baladent de pièce en pièce (rien
// ne sort d'un meuble). Ils disparaissent avec le plan quand le joueur ressort ; ceux qui le chassent (dehors) et ceux qu'il a abattus
// ne reviennent plus. Dans une ville à sauver ils viennent du stock d'un pâté voisin (rien ne loge s'il n'en reste pas) et comptent à
// leur mort. Les essais (?debug=1) les éteignent, sauf debug.ambush.
function lodge(s, it) {
  if (s.refuge.inside) return;
  const { b, plan } = it;
  const roster = (s.lodgings ??= new Map());
  let house = roster.get(b.id);
  if (!house) {
    house = { n: lodgerCount(plan, { hearing: s.mods.hearing, night: s.isNight, rate: ambushRate, force: ambushForce }, Math.random), gone: 0 };
    roster.set(b.id, house);
  }
  it.lodgers = [];
  for (const spot of lodgerSpots(plan, s.player, house.n - house.gone)) {
    const zb = s.director.spawnAt(spot.x, spot.z, 'errant', { lodger: true });
    if (zb) it.lodgers.push(zb);
    else house.gone++;
  }
}

function unlodge(s, it) {
  const house = s.lodgings?.get(it.b.id);
  if (house) for (const zb of it.lodgers ?? []) if (zb.dead || zb.state === 'chase') house.gone++;
}

// Embuscade (src/embuscade.js) : la fouille terminée peut faire sortir un ou deux zombies par la façade, qui chassent
// aussitôt le joueur. Dans une ville à sauver ils sortent du stock d'un pâté voisin (rien ne sort s'il n'en reste pas) et
// comptent à leur mort. Les essais (?debug=1) l'éteignent, sauf debug.ambush.
let ambushRate = DEBUG ? 0 : 1, ambushForce = null;
function ambush(s, b) {
  if (s.refuge.inside) return;
  const n = ambushCount(b.loot, { hearing: s.mods.hearing, night: s.isNight, rate: ambushRate, force: ambushForce }, Math.random);
  let out = 0;
  for (const spot of ambushSpots(s.player, b, n)) {
    const zb = s.director.spawnAt(spot.x, spot.z, 'errant', { ambush: true });
    if (zb) { zb.state = 'chase'; out++; }
  }
  if (out) toast(ambushText(out), 2, 'danger');
}

// Après une fouille (vraies rues) : ce bâtiment peut-il devenir le refuge ? Oui, et le joueur en a déjà un : le bouton
// « Déménager ici » est montré une fois par partie (sans refuge, la mission « Trouve un refuge » le dit déjà). Non :
// sans refuge, le motif (trop petit, trop grand, aucune entrée), une fois par bâtiment ; avec un refuge, on ne le dit
// pas sans qu'on le demande (R), sauf une porte possible depuis une autre façade (bouton grisé : en faire le tour).
// Le conseil attend que la notification du butin ait eu ses 3 s (sinon la file la remplace au bout de 1,2 s), plus le
// retard que la file a déjà pris (un plan trouvé, par exemple, passe avant le butin).
const HINT_WAIT = 3;
function claimHint(s, b, index) {
  const r = s.refuge;
  // Refuge d'un autre survivant : le toast « Déjà le refuge d'un autre survivant » suffit.
  if (s.store.source !== 'tiles' || r.base?.id === b.id || !(r.base || s.goal) || takenBy(s, b)) return;
  const fit = r.suitable({ ...b, index }, s.player);
  const later = (text, seconds, move = false) => { s.hintLater = { text, seconds, index, move, wait: HINT_WAIT + hud.toastBacklog() }; };
  if (fit.ok) {
    if (r.base && !s.moveHinted) later(`Ce bâtiment peut devenir ton refuge : Déménager\u00a0ici${isTouch() ? '' : '\u00a0(R)'}`, 4, true);
  } else if (fit.side) {
    later(fit.why, 3);
  } else if (!r.base && !s.refusedHints.has(b.id)) {
    s.refusedHints.add(b.id);
    later(fit.why, 2.5);
  }
}

// Conseil de fin de fouille, à son heure, si le joueur est encore devant le bâtiment (sinon « Déménager ici » attend
// la fouille suivante).
function tickHint(s, dt) {
  const h = s.hintLater;
  if (!h || (h.wait -= dt) > 0 || s.interior) return;
  s.hintLater = null;
  if (s.refuge.inside || buildingNear(s.grid, s.player.x, s.player.z, 1.6) !== h.index) return;
  if (h.move) s.moveHinted = true;
  toast(h.text, h.seconds);
}

// Après un butin : équipement porté d'office, arme usée jetée, surplus laissé sur place.
function lootNotes(res) {
  for (const k of res.equipped) toast(`${ITEMS[k].name} ${FEMININE_ITEMS.has(k) ? 'équipée' : 'équipé'}`, 2.5, 'success');
  for (const k of res.discarded) toast(discardText(k), 2.5);
  const left = leftText(res.left);
  if (left) toast(left, 3);
}

// Démontage terminé : l'objet disparaît pour 72 h (save.dismantled), son butin va au sac.
function finishProp(s, a) {
  const prop = a.arg;
  save.dismantled[prop.id] = Date.now();
  s.chunks.markGone(prop.id);
  if (s.store.source === 'tiles') online.mark('g', prop.id);
  const loot = rollPropLoot(prop.kind, { axe: a.axe });
  if (!openFinds(s, { title: PROP_TEXTS[prop.kind]?.done ?? 'Démonté', kicker: 'Démontage', found: loot })) {
    const res = addLoot(s.survivor, loot);
    toast(propLootText(prop.kind, loot), 3, 'loot');
    lootNotes(res);
  }
  // Abattre un arbre à la hache l'use comme un coup.
  if (a.axe) {
    const key = s.survivor.weapon?.key;
    if (wearWeapon(s.survivor) === 'broken') toast(`Ta ${ITEMS[key]?.one ?? 'arme'} s'est brisée`, 2.5, 'danger');
  }
  saveStore.markDirty();
}

// Alarme de voiture : phares orange 8 s, zombies attirés à 45 m, et trois errants qui arrivent du quartier.
function carAlarm(s, prop) {
  const k = PROP_KINDS.car;
  propsView.alarm(prop.id, k.alarmTime);
  s.director.lureAt(prop.x, prop.z, { radius: k.alarmRadius, seconds: k.alarmTime });
  for (let i = 0; i < 3; i++) {
    const ang = Math.random() * Math.PI * 2, d = 30 + Math.random() * 12;
    const spot = nearestFree(s.grid, prop.x + Math.sin(ang) * d, prop.z + Math.cos(ang) * d, 8);
    if (spot) s.director.spawnAt(spot.x, spot.z, 'errant');
  }
  toast("L'alarme hurle !", 2.5, 'danger');
}

// « Sac plein : 2 ferrailles laissées sur place ».
function leftText(left) {
  const keys = Object.keys(left ?? {}).filter((k) => left[k] > 0);
  if (!keys.length) return '';
  const fem = keys.every((k) => FEMININE_ITEMS.has(k));
  const many = countOf(left) > 1;
  return `Sac plein : ${countsLabel(left)} ${fem ? (many ? 'laissées' : 'laissée') : many ? 'laissés' : 'laissé'} sur place`;
}

// Objets du sac (touches 1 à 4 et puces) ; le leurre (5) se lance.
function useItem(s, use) {
  if (use === 'craft') { openFieldCraft(s); return; }
  if (use === 'lure') { throwLure(s); return; }
  if (use === 'shoot') { shootFirearm(s); return; }
  const used = useBest(s.survivor, use, s.player);
  if (used) son.play({ Manger: 'eat', Boire: 'drink', Soigner: 'rip' }[ITEMS[used].verb] ?? 'tic');
  if (used && ITEMS[used].sick) {
    toast("Eau de rivière : tu te sens malade. Fais-la bouillir au refuge, c'est mieux", 3.5, 'danger');
    return;
  }
  toast(used ? `${ITEMS[used].name} utilisé` : 'Rien dans ton sac pour ça', 1.5, used ? 'success' : '');
}

// Fabriquer dehors (bouton « Fabriquer », touche V) : carte des recettes sans établi, celles que le sac permet d'abord.
// Un bouton lance la fabrication (chronométrée, interrompue si l'on bouge) ; la carte met le jeu en pause tant qu'elle est ouverte.
function openFieldCraft(s) {
  if (s.refuge.inside) return;
  if (s.action) { toast('Une action est déjà en cours', 1.5); return; }
  const rows = recipeRows(fieldCtx(s), s.survivor);
  const secs = (r) => secondsText(r.time * s.actionMul * s.craftMul);
  const lines = [...rows.filter((r) => r.ok), ...rows.filter((r) => !r.ok)].map((r) => ({
    text: r.name,
    sub: r.ok ? `${r.desc} · ${r.cost}` : r.why,
    off: !r.ok,
    button: r.ok ? { id: `craft:${r.key}`, label: `Fabriquer · ${secs(r)} s` } : null,
  }));
  showCard({
    title: 'Fabriquer', scroll: true, lines,
    buttons: [{ id: 'close', label: 'Fermer' }],
  }, (id) => {
    const key = /^craft:(\w+)$/.exec(id)?.[1];
    if (key && session === s && !s.action && !s.ended) startAction(s, { id: 'craft', arg: key, slot: 'primary', field: true });
  }, { escape: 'close' });
}

// Leurre : 12 m devant le joueur (au dernier point libre si un mur coupe la ligne), ou 15 m devant la porte
// depuis le refuge ; tous les zombies à 45 m ou moins, horde comprise, y vont pendant 20 s.
function throwLure(s) {
  const p = s.player, r = s.refuge;
  let at = null;
  if (!r.inside) {
    const dx = Math.sin(p.yaw), dz = Math.cos(p.yaw);
    at = { x: p.x, z: p.z };
    for (let d = 12; d > 0; d--) {
      const x = p.x + dx * d, z = p.z + dz * d;
      if (lineFree(s.grid, p.x, p.z, x, z)) { at = { x, z }; break; }
    }
  }
  if (r.base) {
    const res = r.apply('lure', at, refugeCtx(s));
    if (!res.ok) { toast(res.msg, 2); return; }
    at = res.lure;
    handleRefugeEvents(s, res.events);
  } else {
    if (!useBest(s.survivor, 'lure')) { toast('Aucun leurre', 2); return; }
    s.director.lureAt(at.x, at.z, { radius: 45, seconds: 20 });
  }
  const door = r.inside ? r.openingsWorld()[0] : null;
  baseView.setLure({ x: at.x, z: at.z, fromX: door ? door.x : p.x, fromZ: door ? door.z : p.z, seconds: 20 });
  son.play('swing');
  toast('Leurre lancé', 1.5, 'success');
  saveStore.markDirty();
}

// « 3,5 » : une durée en secondes, au dixième près, virgule française (« 4 » quand elle est ronde).
function secondsText(t) {
  return String(Math.round(t * 10) / 10).replace('.', ',');
}

// Compétences (skills.js) : le jeu de points de la partie en cours (la saison jouée, sinon le jeu libre) et ses effets. La
// sauvegarde est relue à chaque appel : une reprise ou un import peut en changer le profil.
function skillSet(s) {
  const season = !!s?.city?.season;
  return bucketFor(save.profile, season ? 'season' : 'free', season ? s.seasonId : null);
}
function skillEffects(s) {
  return effectsOf(skillSet(s));
}
// Gagne des points ; un niveau franchi s'annonce (« Combat : niveau 3 ») et la partie est à enregistrer.
function gainSkill(s, skill, amount) {
  const r = addXp(skillSet(s), skill, amount);
  if (!r.up) return;
  toast(levelUpText(skill, r.level), 3, 'success');
  saveStore.markDirty();
}

// Coup : l'arme s'use à chaque coup qui touche et peut se briser ; il interrompt une action dehors.
function attack(s) {
  const p = s.player, sv = s.survivor;
  const before = p.kills;
  const fx = skillEffects(s); // Combat : dégâts plus forts, arme qui s'use moins
  const ready = p.attackTimer <= 0; // sinon le coup n'part pas : pas de bruit non plus
  const hits = playerAttack(p, s.director.zombies, s.grid, weaponDamage(sv) * fx.damageMul);
  if (ready) son.play('swing');
  if (hits.length) son.play('hit', { kill: p.kills > before, delay: 0.09 });
  if (s.action && !s.action.inside) cancelAction(s);
  if (hits.length) {
    const key = sv.weapon?.key;
    if (wearWeapon(sv, fx.wearKeep) === 'broken') toast(`Ta ${ITEMS[key]?.one ?? 'arme'} s'est brisée`, 2.5, 'danger');
  }
  if (p.kills > before) {
    save.profile.kills += p.kills - before;
    toast('Zombie à terre', 1);
  }
  // Combat : un point par zombie touché, quatre de plus par zombie abattu (le niveau gagné passe derrière « Zombie à terre »).
  if (hits.length) gainSkill(s, 'combat', hits.length * GAIN.hit + Math.max(0, p.kills - before) * GAIN.kill);
}

// Tir (touche F, puce « Tirer ») : pistolet ou fusil du sac, une munition, sur le zombie le plus proche devant le joueur (tir.js).
// Zombies seulement. Le coup de feu s'entend de loin : les zombies alentour viennent voir ; la nuit près du refuge, quelques
// errants de plus. Les points de Tir viennent des zombies touchés et abattus.
function shootFirearm(s) {
  const p = s.player, sv = s.survivor;
  if (p.hidden) { toast('Pas de tir depuis le refuge', 1.5); return; }
  if (s.driving) { toast('Pas de tir au volant', 1.5); return; }
  const fx = skillEffects(s);
  const res = fireShot(sv, p, s.director.zombies, s.grid, { fx });
  if (!res.ok) {
    if (res.msg) toast(res.msg, 1.5, res.why === 'notarget' ? '' : 'danger');
    return;
  }
  if (s.action && !s.action.inside) cancelAction(s);
  const ground = s.grid?.terrain?.enabled ? groundAt(s.grid, p.x, p.z) : 0;
  tirView.fire({ gun: res.gun, from: res.from, aim: res.aim, to: res.to, miss: res.hits === 0, y: ground, hold: SHOT.hold });
  son.play('shot', { gun: res.gun });
  // Petite vague de nuit près du refuge : des errants arrivent du quartier, avant que le bruit n'attire tout le monde.
  const base = s.refuge.anchor();
  const dist = base ? Math.hypot(base.x - p.x, base.z - p.z) : null;
  const wave = shotWave(res.gun, { night: s.isNight, distToRefuge: dist });
  let came = 0;
  for (let i = 0; i < wave && s.director.zombies.length < 60; i++) {
    const ang = Math.random() * Math.PI * 2, d = 25 + Math.random() * 15;
    const spot = nearestFree(s.grid, p.x + Math.sin(ang) * d, p.z + Math.cos(ang) * d, 8);
    if (spot && s.director.spawnAt(spot.x, spot.z, 'errant')) came++;
  }
  s.director.lureAt(res.noise.x, res.noise.z, res.noise);
  if (res.kills) save.profile.kills += res.kills;
  const left = res.ammoLeft === 0 ? ' · plus de munitions' : '';
  if (res.kills) toast(`${res.kills > 1 ? `${res.kills} zombies à terre` : 'Zombie à terre'}${left}`, 1.2);
  else if (res.hits) toast(`${SHOT_TEXT.hit(res.hits)}${left}`, 1.2);
  else toast(`${SHOT_TEXT.miss}${left}`, 1.2);
  if (came) toast('Le coup de feu a réveillé le quartier', 2.5, 'danger');
  // Tir : trois points par zombie touché, douze de plus par zombie abattu (passe derrière le message du coup).
  if (res.hits) gainSkill(s, 'tir', res.hits * GAIN.shotHit + res.kills * GAIN.shotKill);
  saveStore.markDirty();
}

// Sac perdu à la mort : repris en passant à 1,5 m ou moins, dans la limite de la place du sac.
function pickBag(s) {
  const d = save.dropBag, p = s.player;
  if (!d || p.hidden) return;
  const at = s.store.proj.toLocal(d.lat, d.lon);
  if (Math.hypot(at.x - p.x, at.z - p.z) > 1.5) return;
  let moved = 0;
  // Le plus grand sac perdu se porte d'abord : sa place sert au reste du contenu.
  const packKey = Object.keys(d.bag).filter((k) => ITEMS[k]?.equip === 'bag' && d.bag[k] > 0)
    .sort((a, b) => ITEMS[b].capacity - ITEMS[a].capacity)[0];
  if (packKey && equipFrom(s.survivor, packKey, d.bag)) moved += 1;
  // Ce qu'on portait en mourant se remet en place s'il y a la place ; une pièce qui s'use, dont l'emplacement est pris, attend au sol.
  moved += recoverGear(s.survivor, d);
  const held = heldOnGround(d);
  for (const k of Object.keys(d.bag)) if (!held.has(k)) moved += moveItems(d.bag, s.survivor.inventory, k, d.bag[k], bagCapacity(s.survivor));
  if (!countOf(d.bag)) save.dropBag = null;
  else if (!Object.keys(d.worn ?? {}).length) delete d.worn;
  if (moved) {
    toast('Sac récupéré', 2.5, 'loot');
    saveStore.flush('sac');
  }
  if (save.dropBag) toast(held.size ? `Reste au sol : ${countsLabel(d.bag)}. Retire ce que tu portes au même emplacement pour le reprendre` : leftText(d.bag), 2.5);
}

// ---------- Refuge ----------

// Action du refuge appliquée tout de suite (entrer, sortir, s'installer, déménager, caisse, sirène), ou à la fin
// de son chronomètre (clouer, réparer, plaque, piège, dormir).
function runRefuge(s, a) {
  const r = s.refuge;
  if (a.id === 'move' && !a.confirmed) {
    const left = r.overflowFor(s.store.buildings[a.arg]);
    showCard({
      title: 'Déménager ici ?', tone: 'warn',
      lines: [
        'Ton coffre et tes aménagements suivent.',
        left ? `Coffre trop petit ici : ${left} objet${left > 1 ? 's resteront' : ' restera'} dans une caisse devant l'ancien refuge.` : '',
        'Tes barricades et tes pièges actuels sont perdus.',
      ],
      buttons: [{ id: 'move', label: 'Déménager', primary: true }, { id: 'cancel', label: 'Annuler' }],
    }, (id) => { if (id === 'move' && session === s) runRefuge(s, { ...a, confirmed: true }); }, { escape: 'cancel' });
    return;
  }
  const claiming = a.id === 'claim' || a.id === 'move';
  const res = r.apply(a.id, a.arg, refugeCtx(s, claiming ? claimCtx(s, a.arg) : {}));
  if (!res.ok) { toast(res.msg, 2.5); return; }
  handleRefugeEvents(s, res.events ?? []);
  city.onRefugeAction(s, a);
  if (claiming) {
    // Première installation : stockage persistant demandé (4.1), un refus est ignoré.
    if (a.id === 'claim') saveStore.persist();
    // Refuge partagé (drapeau sarcelle chez les autres), hors zone privée ; le serveur décide (premier arrivé).
    online.refuge(save.base?.id ?? null);
    city.onClaim(s);
    s.flagsDirty = true;
    // Le refuge est dans ce monde-ci : il devient la maison de la session.
    s.home = true;
    s.goal = null;
    renderConditions();
    toast(res.msg, 6, 'success');
    openPanel(s);
  } else if (a.id === 'enter') {
    son.play('door');
    openPanel(s);
    if (res.msg) toast(res.msg, 3, 'loot');
  } else if (a.id === 'exit') {
    son.play('door');
    panel.close();
    saveNow('sortie');
  } else if (a.id === 'orphan') {
    toast(res.msg, 3, 'loot');
  } else if (a.id === 'siren') {
    toast(res.msg, 4, 'danger');
  } else if (res.msg) {
    toast(res.msg, 2.5, 'success');
  }
}

// Événements du refuge : toasts (5.3), carte « Vague repoussée », sauvegarde.
function handleRefugeEvents(s, events) {
  for (const e of events) {
    switch (e.type) {
      case 'night-soon':
        if (e.minutes > 0) toast(`La nuit tombe dans ${e.minutes} min (${localTimeLabel(new Date(e.at), s.weather.utcOffsetSeconds)})`, 5);
        else toast('La nuit tombe : une horde va se former', 5, 'danger');
        break;
      case 'alert':
        son.play('horn');
        if (s.action?.id === 'sleep') {
          cancelAction(s);
          toast('Impossible de dormir : la horde approche', 3, 'danger');
        }
        break;
      case 'wave-start':
        son.play('boom');
        toast('La horde attaque !', 3, 'danger');
        break;
      case 'breach':
        son.play('breach');
        toast(e.msg, 3, 'danger');
        break;
      case 'trap':
        son.play('trap');
        break;
      case 'intrusion':
        son.play('breach');
        toast(e.msg, 3.5, 'danger');
        // Éjecté dehors : panneau fermé, action du refuge interrompue.
        if (e.ejected) {
          panel.close();
          if (s.action?.inside) cancelAction(s);
        }
        break;
      case 'wave-end':
        if (e.outcome === 'repelled') {
          showCard({
            title: 'Vague repoussée', tone: 'success', art: 'refuge', autoHideMs: 6000,
            lines: [
              `${e.killed} zombies sur ${e.N}`,
              countOf(e.reward) ? `Butin au coffre : ${countsLabel(e.reward)}` : '',
              e.held ? "Nuit tenue : c'est écrit dans ton carnet" : '',
            ],
            buttons: [{ id: 'ok', label: 'Continuer', primary: true }],
          });
        } else toast(e.msg, 4, e.outcome === 'dawn' ? 'success' : 'danger');
        break;
      case 'reserve':
        if (countOf(e.items)) toast(`Réserve du jour : ${countsLabel(e.items)} au coffre`, 3, 'loot');
        break;
      case 'rain-water':
        toast('Pluie récupérée : +1 eau au coffre', 3, 'loot');
        break;
      case 'dirty':
        if (e.urgent) saveStore.flush('refuge');
        else saveStore.markDirty();
        break;
      default:
        break;
    }
  }
}

// Bandeau de la horde : pendant la grâce qui suit un réveil, l'attaque attend la fin de la grâce (et non « 0:00 »).
function graceText(s, text) {
  if (!text || !s.respawnedAt) return text;
  const grace = HORDE.respawnGrace - (Date.now() - s.respawnedAt) / 1000;
  return grace > 0 ? text.replace(/^Horde dans 0:00/, `Horde dans ${clockLabel(grace)}`) : text;
}

function craftCtx(s) {
  const b = s.refuge.base;
  return { chest: b.chest, bag: s.survivor.inventory, upgrades: b.upgrades, plans: save.profile.plans, chestCap: chestCap(b), perk: b.perk };
}

// Fabrication dehors : ni coffre ni aménagement, ingrédients et produit passent par le sac (crafting.js, `field`).
function fieldCtx(s) {
  const sv = s.survivor;
  return { field: true, bag: sv.inventory, bagCap: bagCapacity(sv), upgrades: [], plans: save.profile.plans };
}

// Vue du panneau (RefugeView, 7.4) : défense, fabrication, coffre, pied et carnet.
function refugeView(s) {
  const r = s.refuge, b = r.base, sv = s.survivor;
  const ctx = refugeCtx(s);
  const cap = chestCap(b);
  const bagN = bagUsed(sv), bagMax = bagCapacity(sv), chestN = countOf(b.chest);
  const rows = [];
  for (const [key, item] of Object.entries(ITEMS)) {
    const inChest = b.chest[key] ?? 0, inBag = sv.inventory[key] ?? 0;
    if (!inChest && !inBag) continue;
    const buttons = [];
    if (inChest) buttons.push({ action: 'take', arg: key, label: 'Prendre', enabled: bagN < bagMax, why: 'Sac plein' });
    if (inBag) buttons.push({ action: 'put', arg: key, label: 'Déposer', enabled: chestN < cap, why: 'Coffre plein' });
    // Équiper : la pièce portée (si elle est d'un autre type) revient d'où vient la nouvelle ; une arme entamée est jetée.
    if (item.equip && key !== wornKey(sv, item.equip)) {
      const lost = discardedBy(sv, key);
      buttons.push({ action: 'equip', arg: key, label: lost ? `Équiper · ta ${ITEMS[lost].one} usée sera jetée` : 'Équiper', enabled: true });
    }
    rows.push({ key, name: item.name, chest: inChest, bag: inBag, buttons });
  }
  const weapon = WEAPONS[sv.weapon?.key] ?? WEAPONS.batte;
  const wear = weapon.uses && Number.isFinite(sv.weapon?.uses) ? ` ${sv.weapon.uses}/${weapon.uses}` : '';
  const clothing = sv.clothing ? ITEMS[sv.clothing]?.name ?? 'Veste légère' : 'Veste légère';
  const sleep = r.check('sleep', null, ctx);
  const view = {
    title: r.title(),
    perk: r.perkLine(),
    night: graceText(s, r.nightLine(ctx)),
    defense: r.defenseRows(ctx),
    extras: r.extras(ctx),
    craft: recipeRows(craftCtx(s), sv).map((row) => ({
      key: row.key, name: row.name, desc: row.desc, cost: row.cost, art: Object.keys(RECIPES[row.key]?.makes ?? {})[0] ?? null,
      button: { action: 'craft', arg: row.key, label: `Fabriquer · ${secondsText(row.time * s.craftMul)} s`, enabled: row.ok && !s.action, why: s.action ? 'Action en cours' : row.why },
    })),
    chest: {
      head: `Coffre ${chestN}/${cap} · Sac ${bagN}/${bagMax}`,
      gear: [`Arme : ${weapon.name}${wear}`, `Vêtement : ${clothing}`, ...['head', 'legs', 'offhand'].filter((slot) => sv[slot]).map((slot) => `${SLOT_LABEL[slot]} : ${ITEMS[sv[slot]].name}`),
        `Sac : ${sv.pack ? ITEMS[sv.pack]?.name ?? 'Sac de base' : 'Sac de base'}`].join(' · '),
      rows,
      buttons: [
        { action: 'prepare', arg: null, label: 'Préparer le sac', enabled: bagN < bagMax, why: 'Sac plein' },
        { action: 'deposit', arg: null, label: 'Tout déposer', enabled: bagN > 0 && chestN < cap, why: bagN ? 'Coffre plein' : 'Sac vide' },
        // Enlever le sac de randonnée : il va au coffre avec ce qui ne tient plus dans les 30 places de base.
        sv.pack ? { action: 'unpack', arg: null, label: `Enlever : ${ITEMS[sv.pack]?.name ?? 'sac'}`, enabled: packSurplus(sv) + 1 <= cap - chestN, why: PACK_REMOVE_FULL } : null,
      ],
    },
    // Espaces insécables dans les guillemets : « Déménager ici » ne se coupe pas en fin de ligne sur téléphone.
    hint: 'Changer de refuge : fouille un autre bâtiment, puis «\u00a0Déménager ici\u00a0» devant lui. Ton coffre et tes aménagements suivent.',
    footer: [
      { action: 'sleep', arg: null, label: `Dormir · ${TIMES.sleep} s`, enabled: sleep.ok && !s.action, why: s.action ? 'Action en cours' : sleep.why },
      { action: 'missions', arg: null, label: 'Missions', enabled: true },
      { action: 'exit', arg: null, label: 'Sortir', enabled: true },
    ],
    journal: save.profile.journal.map((l) => l.text),
  };
  return asleep(s) ? lockButtons(view, 'Tu dors') : view;
}

// Le joueur dort : rien d'autre n'est possible (ni fabriquer, ni ranger, ni sortir) tant que le sommeil dure ; seule
// l'alerte de la horde le réveille.
const asleep = (s) => s.action?.id === 'sleep';

// Copie de la vue du panneau où tous les boutons sont grisés, avec le motif `why`.
function lockButtons(v, why) {
  if (Array.isArray(v)) return v.map((x) => lockButtons(x, why));
  if (!v || typeof v !== 'object') return v;
  const out = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, lockButtons(x, why)]));
  return typeof out.action === 'string' && typeof out.label === 'string' ? { ...out, enabled: false, why } : out;
}

// Ouvre le panneau du refuge (onglet Défense), ou le met à jour s'il l'est déjà.
function openPanel(s) {
  if (!s.refuge.base || !s.refuge.inside) return;
  // Sur téléphone, la feuille du refuge prend la place de la carte des environs.
  if (phoneLayout.matches) minimap.close();
  panel.render(refugeView(s));
  if (!panel.isOpen()) panel.open('defense');
  s.lastPanel = performance.now();
}

// Panneau relu (PV, coffre, nuit) ; fermé si le joueur n'est plus au refuge (éjecté, refuge disparu).
function renderPanel(s) {
  if (!panel.isOpen()) return;
  if (!s.refuge.base || !s.refuge.inside) { panel.close(); return; }
  panel.render(refugeView(s));
  s.lastPanel = performance.now();
}

// Boutons du panneau (Button.action de 7.4).
function onPanelAction(action, arg) {
  const s = session;
  if (!s?.player || s.ended || !s.refuge.base) return;
  const b = s.refuge.base, sv = s.survivor;
  if (asleep(s)) { toast('Tu dors : tu ne peux rien faire d\'autre', 1.5); return; }
  switch (action) {
    case 'nail': case 'repair': case 'plate': case 'trap': case 'sleep':
      if (s.action) toast('Une action est déjà en cours', 1.5);
      else startAction(s, { id: action, arg, slot: action === 'sleep' ? 'secondary' : 'primary' });
      break;
    case 'lure':
      throwLure(s);
      break;
    case 'siren':
      runRefuge(s, { id: 'siren', arg: null });
      break;
    case 'craft':
      if (s.action) toast('Une action est déjà en cours', 1.5);
      else startAction(s, { id: 'craft', arg, slot: 'primary' });
      break;
    case 'take':
      if (moveItems(b.chest, sv.inventory, arg, 1, bagCapacity(sv))) saveStore.markDirty();
      break;
    case 'put':
      if (moveItems(sv.inventory, b.chest, arg, 1, chestCap(b))) saveStore.markDirty();
      break;
    case 'equip':
      equipItem(s, arg);
      break;
    case 'prepare': {
      const got = prepareBag(sv.inventory, b.chest, bagCapacity(sv));
      toast(countOf(got) ? `Sac préparé : ${countsLabel(got)}` : 'Rien à ajouter au sac', 2.5, countOf(got) ? 'loot' : '', got);
      if (countOf(got)) saveStore.markDirty();
      break;
    }
    case 'unpack': {
      const packName = ITEMS[sv.pack]?.name ?? 'Sac';
      const res = removePack(sv, b.chest, chestCap(b));
      toast(res.ok ? `${packName} enlevé · au coffre : ${countsLabel(res.moved)}` : res.why, 3, res.ok ? 'loot' : '');
      if (res.ok) saveStore.markDirty();
      break;
    }
    case 'deposit': {
      const moved = depositAll(sv.inventory, b.chest, chestCap(b));
      toast(countOf(moved) ? `Déposé au coffre : ${countsLabel(moved)}` : 'Coffre plein', 2.5, countOf(moved) ? 'loot' : '', moved);
      if (countOf(moved)) saveStore.markDirty();
      break;
    }
    case 'missions':
      showMissions(s);
      break;
    case 'exit':
      cancelAction(s);
      runRefuge(s, { id: 'exit', arg: null });
      break;
    default:
      break;
  }
  if (panel.isOpen()) renderPanel(s);
}

// « Équiper » : depuis le coffre s'il en a un, sinon depuis le sac.
function equipItem(s, key) {
  const sv = s.survivor, b = s.refuge.base;
  const from = (b?.chest?.[key] ?? 0) > 0 ? b.chest : sv.inventory;
  const lost = discardedBy(sv, key);
  const refused = packSwapRefusal(sv, key);
  if (refused) { toast(refused, 2.5); return; }
  if (!ITEMS[key] || !equipFrom(sv, key, from)) return;
  toast(`${ITEMS[key].name} ${FEMININE_ITEMS.has(key) ? 'équipée' : 'équipé'}${lost ? `. ${discardText(lost)}` : ''}`, 3, 'success');
  saveStore.markDirty();
}

// ---------- Missions, mort et cartes ----------

// Carte « Missions » : 3 livraisons calculées depuis la porte du refuge.
function showMissions(s) {
  const door = s.refuge.openingsWorld()[0];
  const from = door ? { x: door.ax, z: door.az } : { x: s.player.x, z: s.player.z };
  const list = offerMissions(s.store.pois, from, 3);
  showCard({
    title: 'Missions',
    lines: list.map((q, i) => ({ text: missionLine(q), button: { id: `m${i}`, label: 'Accepter' } })),
    buttons: [{ id: 'close', label: 'Fermer' }],
  }, (id) => {
    const q = list[Number(/^m(\d)$/.exec(id)?.[1])];
    if (q && session === s) startMission(s, q);
  }, { escape: 'close' });
}

function startMission(s, q) {
  q.killsAtStart = s.player.kills;
  s.quest = q;
  s.player.carrying = false;
  renderConditions();
  announceObjective();
}

// Fin de livraison : récompense au coffre (le surplus au sac), score ; ou échec au chrono.
function finishMission(s, won) {
  const q = s.quest, p = s.player;
  s.quest = null;
  p.carrying = false;
  renderConditions();
  if (!won) {
    showCard({ title: 'Mission échouée', tone: 'danger', lines: ['Trop tard : le temps est écoulé.'], buttons: [{ id: 'ok', label: 'Continuer', primary: true }] }, null, { escape: 'ok' });
    saveStore.markDirty();
    return;
  }
  const kills = Math.max(0, p.kills - (q.killsAtStart ?? 0));
  const reward = questReward(q, { rewardBonus: s.mods.rewardBonus });
  const lines = [`Livré ${placeWith('à', q.dropoff)} en ${questDuration(q.elapsed)} · ${kills} zombie${kills > 1 ? 's' : ''} à terre`];
  const b = s.refuge.base;
  if (b) {
    const res = storeItems(reward, b.chest, chestCap(b), s.survivor.inventory, bagCapacity(s.survivor));
    if (countOf(res.chest)) lines.push(`Récompense déposée au coffre : ${countsLabel(res.chest)}`);
    if (countOf(res.bag)) lines.push(`Coffre plein : ${countsLabel(res.bag)} dans ton sac`);
    if (countOf(res.lost)) lines.push(`Coffre et sac pleins : ${countsLabel(res.lost)} perdu`);
  } else {
    const res = addLoot(s.survivor, reward);
    const got = { ...res.stored };
    for (const k of res.equipped) got[k] = (got[k] ?? 0) + 1;
    if (countOf(got)) lines.push(`Récompense dans ton sac : ${countsLabel(got)}`);
    const left = leftText(res.left);
    if (left) lines.push(left);
  }
  const left = Math.max(0, q.timeLimit - q.elapsed);
  const score = Math.round((100 + Math.round(left) + kills * 10) * (1 + (s.mods.rewardBonus ?? 0) / 100));
  save.profile.deliveries += 1;
  saveStore.flush('mission');
  showCard({ title: 'Livraison réussie', tone: 'success', art: 'victoire', lines, score: `${score} points`, buttons: [{ id: 'ok', label: 'Continuer', primary: true }] }, null, { escape: 'ok' });
}

// « du supermarché », « de la pharmacie » : lieu connu le plus proche (200 m au plus), ou null.
function placeNear(s, p) {
  let best = null, bestD = 200;
  for (const poi of s.store.pois) {
    const d = Math.hypot(poi.x - p.x, poi.z - p.z);
    if (d < bestD) { best = poi; bestD = d; }
  }
  return best ? placeWith('à', best).replace(/^au /, 'du ').replace(/^à /, 'de ') : null;
}

// Mort : le sac reste au sol (flèche violette), l'arme s'abîme, la mission échoue ; carte « Tu es tombé ».
function onDeath(s) {
  const p = s.player, sv = s.survivor, r = s.refuge;
  // Mort dans un intérieur : il se défait, et le sac reste devant la porte (pas dans les murs d'un bâtiment fermé).
  const dropAt = s.interior ? { x: s.interior.plan.entry.ox, z: s.interior.plan.entry.oz } : null;
  interior.close(s, { instant: true });
  s.ended = true;
  // Les autres survivants le voient à terre pendant 10 s.
  s.downUntil = performance.now() + 10000;
  const fall = city.onDeath(s); // ville à sauver : un habitant non infecté devient zombie là où tu es tombé
  cancelAction(s);
  cars.abort(s); // mort au volant : la voiture reste là où elle est
  panel.close();
  son.silence();
  son.play('death');
  p.carrying = false;
  const lines = [s.deathCause && !s.lastBite ? s.deathCause : 'Les zombies ont eu raison de toi.'];
  if (fall) lines.push(HABITANT_TEXT.fell(fall));
  // Nouveau personnage : ses compétences repartent de zéro (elles sont liées au personnage), dans une ville à sauver.
  if (s.city && resetSkills(skillSet(s))) { lines.push('Ton nouveau personnage repart sans compétences.'); saveStore.markDirty(); }
  const pen = deathPenalty(sv);
  if (countOf(pen.bag)) {
    const ll = dropAt ? s.store.proj.toLatLon(dropAt.x, dropAt.z) : playerLatLon(s);
    if (save.dropBag) lines.push('Ton ancien sac est perdu');
    save.dropBag = { lat: ll.lat, lon: ll.lon, at: Date.now(), bag: pen.bag };
    if (Object.keys(pen.worn).length) save.dropBag.worn = pen.worn;
    const near = placeNear(s, dropAt ?? p);
    const gear = Object.keys(pen.worn).length ? 'Ton sac et ton équipement sont restés' : 'Ton sac est resté';
    lines.push(near ? `${gear} près ${near} : la flèche violette t'y mène` : `${gear} là où tu es tombé : la flèche violette t'y mène`);
  }
  if (s.quest) {
    s.quest = null;
    renderConditions();
  }
  save.profile.deaths += 1;
  saveStore.flush('mort');
  // Dans une ville à sauver, l'état de la ville d'un coup d'œil : habitants sauvés, zombies restants, pâtés libérés. En saison la ville est celle
  // du serveur : la carte attend ses compteurs (ta chute, tes derniers abattages), jamais plus de 3 s, au lieu de montrer la ville d'avant.
  const showDeath = () => {
    const town = city.summary(s);
    showCard({
      title: 'Tu es tombé', tone: 'danger', art: 'mort', lines, stats: town ?? undefined,
      buttons: [{ id: 'wake', label: r.base && s.store.source === 'tiles' ? 'Se réveiller au refuge' : 'Repartir', primary: true }, { id: 'menu', label: 'Menu' }],
    }, (id) => {
      if (session !== s) return;
      if (id === 'menu') toMenu();
      else wakeUp(s);
    }, { escape: 'wake' });
  };
  const counts = city.settled(s);
  if (counts) counts.then(() => { if (session === s && s.ended) showDeath(); });
  else showDeath();
}

// Carte de jeu (#card). `onButton(id)` reçoit le bouton touché ; `escape` : le bouton que déclenche Échap.
// Une carte sans autoHideMs attend une réponse et met le jeu en pause. `value` : champ de la carte (code d'invitation).
function showCard(spec, onButton = null, { escape = null } = {}) {
  const info = { blocking: !(spec.autoHideMs > 0), escape, onButton };
  cardInfo = info;
  // Une carte qui attend une réponse passe devant la carte des environs et devant la fenêtre « Trouvé » : elles se referment.
  if (info.blocking) {
    minimap.close();
    finds.close();
    dressing.close();
  }
  card.show(spec, (id, value) => {
    if (cardInfo === info) cardInfo = null;
    onButton?.(id, value);
  });
  return info;
}

function hideCard() {
  cardInfo = null;
  card.hide();
}

// Échap sur une carte qui attend : comme son bouton prévu (sinon, simple fermeture).
function pressCard(id) {
  const info = cardInfo;
  hideCard();
  if (id) info?.onButton?.(id);
}

// Notification du HUD (seulement en partie).
function toast(text, seconds = 2, kind = '', counts = null) {
  if (!session) return;
  if (kind === 'loot') son.play('tic');
  if (finds.isOpen() || dressing.isOpen()) { findsToasts.push([text, seconds, kind, counts]); return; }
  hud.toast(text, seconds, kind, counts ? Object.keys(counts).filter((k) => counts[k] > 0) : null);
}

// Ce que le HUD affiche en plus de l'état du joueur : boutons d'action, flèches, bandeau, ligne du refuge.
function hudInfo(s) {
  const p = s.player, r = s.refuge;
  const arrows = [];
  const target = s.quest ? currentTarget(s.quest) : s.cityTarget ?? null;
  if (target) arrows.push({ kind: 'quest', x: target.x, z: target.z, near: Math.hypot(target.x - p.x, target.z - p.z) < NEAR_ARROW });
  const centre = r.base ? r.anchor() : null;
  if (centre && !r.inside && Math.hypot(centre.x - p.x, centre.z - p.z) >= NEAR_ARROW) arrows.push({ kind: 'home', x: centre.x, z: centre.z });
  if (save.dropBag) {
    const b = s.store.proj.toLocal(save.dropBag.lat, save.dropBag.lon);
    arrows.push({ kind: 'bag', x: b.x, z: b.z, near: Math.hypot(b.x - p.x, b.z - p.z) < NEAR_ARROW });
  }
  // Ta voiture : une flèche comme le refuge (estompée tout près).
  const carArrow = r.inside ? null : cars.arrow(s, NEAR_ARROW);
  if (carArrow) arrows.push(carArrow);
  // Fronts de la horde (aucun par brouillard), vus depuis le refuge.
  if (centre) {
    for (const angle of r.hordeArrows()) {
      const v = frontVector(angle);
      arrows.push({ kind: 'horde', x: centre.x + v.x * 60, z: centre.z + v.z * 60 });
    }
  }
  // Autres survivants : 3 flèches sarcelle au plus (25 à 150 m, puis secteurs lointains jusqu'à 400 m).
  if (onlineOn) arrows.push(...survivorArrows(s));
  // Boutons : l'action en cours dans son emplacement ; sur téléphone, la feuille du panneau ouverte les remplace.
  let primary = null, secondary = null;
  const a = s.action;
  if (a) {
    const busy = { label: a.label, icon: a.icon, busy: true, progress: a.t / a.time };
    if (a.slot === 'secondary') secondary = busy;
    else primary = busy;
  } else if (!(sheetLayout.matches && panel.isOpen() && !panel.isFolded())) {
    const m = s.menu;
    if (m?.primary) primary = { label: m.primary.label, icon: actionIcon(m.primary) };
    if (m?.secondary) secondary = { label: m.secondary.label, icon: actionIcon(m.secondary), off: !!m.secondary.off };
  }
  const text = graceText(s, r.bannerText());
  return {
    primary, secondary, arrows, target, anchorDy: s.anchorDy ?? 0,
    banner: text ? { text, alert: r.phase === 'alerte' } : null,
    // Ville de secours : le refuge n'y est pas, pas de ligne.
    baseLine: r.base && s.store.source === 'tiles' ? r.statusLine({ player: p }) : '',
    refugeButton: r.inside && !!r.base && !panel.isOpen(),
    // Bouton « Fabriquer » : dehors, quand le sac contient de quoi faire au moins une recette sans établi.
    craftN: r.inside || asleep(s) ? 0 : fieldReady(s.survivor.inventory),
    saveWarn: otherTab(),
    // Pastille du jeu en ligne (null : jeu en ligne inactif) et roue des gestes.
    online: onlineOn ? onlinePill(s) : null,
    wheel: { open: input.state.wheelOpen, enabled: onlineOn && LIVE.has(online.status) },
  };
}

// Ce que montre la carte des environs : centrée sur le point visé par la caméra (l'ancre du refuge quand on y est),
// tournée avec elle ; refuge, mission (couleur de la balise), sac perdu, zombies proches et fronts de la horde.
// Fond de la mini-carte (carte-marques.js) : bâti teinté selon son pâté, contour ambre s'il est fouillé (par toi, ou par un autre survivant).
function mapMarksOf(s) {
  const tiles = s.store.source === 'tiles';
  s.mapMarks ??= makeMapMarks({
    rt: s.city ?? null,
    searched: (b) => isSearched(s, b),
    searchedCount: () => (tiles ? Object.values(save.searched ?? {}).filter((e) => searchedWhole(e, Date.now(), LIMITS.searchedMs)).length : s.searchedLocal.size),
    other: (b) => tiles && !!online.searchedByOther(b.id),
    otherCount: () => online.searchedCount(),
  });
  return s.mapMarks;
}

function mapInfo(s) {
  const p = s.player, r = s.refuge, at = s.viewAt ?? p;
  const target = s.quest ? currentTarget(s.quest) : s.cityTarget ?? null;
  const centre = r.base ? r.anchor() : null;
  return {
    x: at.x, z: at.z, yaw: s.cameraYaw, player: p, playerYaw: p.yaw, playerHidden: !!p.hidden,
    home: centre, homeId: r.base?.id ?? null,
    target: target && { x: target.x, z: target.z, kind: s.quest?.stage === 'toPickup' ? 'warn' : 'success' },
    bag: save.dropBag ? s.store.proj.toLocal(save.dropBag.lat, save.dropBag.lon) : null,
    zombies: s.director.zombies, fog: s.weather?.kind === 'fog',
    others: onlineOn ? s.othersNow.map((o) => s.store.proj.toLocal(o.lat, o.lon)) : [],
    marks: mapMarksOf(s),
    fronts: centre ? r.hordeArrows().map((a) => { const v = frontVector(a); return { x: centre.x + v.x * 60, z: centre.z + v.z * 60 }; }) : [],
  };
}

// Points de quête génériques (campagne) : recalés sur une case libre quand leur quartier est construit.
function snapQuestTargets(s) {
  for (const t of [s.quest.pickup, s.quest.dropoff]) {
    if (t.snapped || !s.grid.chunks.size) continue;
    const spot = nearestOpen(s.grid, t.x, t.z, 40, 1, 30);
    if (spot) { t.x = spot.x; t.z = spot.z; t.snapped = true; }
  }
}

function buildingTitle(b) {
  return b.name ?? BUILDING_LABELS[b.loot] ?? 'Bâtiment';
}

function syncScene(s, dt) {
  const p = s.player;

  // Balise de quête : jaune au ramassage, verte à la livraison.
  const target = s.quest ? currentTarget(s.quest) : null;
  s.beacon.visible = !!target;
  if (target) {
    const color = s.quest.stage === 'toPickup' ? 0xffc23d : 0x3fd08f;
    if (s.beaconColor !== color) { s.beacon.userData.setColor(color); s.beaconColor = color; }
    // Relief : la balise est posée sur le sol, son réticule penché selon la pente.
    const relief = !!s.grid.terrain?.enabled;
    s.beacon.position.set(target.x, relief ? groundAt(s.grid, target.x, target.z) : 0, target.z);
    if (relief) s.beacon.userData.tilt(groundNormal(s.grid, target.x, target.z, beaconNormal));
    s.beacon.userData.update(performance.now() / 1000, characters.reduceMotion.matches);
  }

  // Caméra isométrique ; les murs qui cachent le joueur sont découpés par le shader des bâtiments.
  // Au refuge, elle recule (zoom × 34/28, 30 m au moins) et vise le bâtiment, tangage 1,1 ; la lampe et la pluie suivent
  // ce point. Pendant l'alerte et la vague, elle ne recule pas au-delà de 52 m d'empreinte (33 m dans le brouillard, où
  // la horde apparaît de 35 à 50 m) : la horde apparaît hors écran. Sur un écran très large (32:9, tiroir ouvert à
  // l'horizontale), elle ne recule pas au point de refermer le brouillard sur le joueur. Elle se redresse quand elle
  // recule (tangage plancher), et le monde est construit avant qu'elle y soit.
  const r = s.refuge;
  const home = r.inside ? r.anchor() : null;
  const at = home ?? p;
  s.viewAt = at;
  const want = home ? Math.max(ZOOM.refugeMin, Math.min(zoomMax(lowPower), (s.zoomWant * ZOOM.refugeBase) / ZOOM.base)) : s.zoomWant;
  const pitchWant = home ? ZOOM.refugePitch : s.cameraPitch;
  const capBase = home ? ZOOM.refugeBase : ZOOM.base;
  const danger = r.phase === 'alerte' || r.phase === 'vague';
  const fogWave = r.wave ? !!r.wave.fog : s.weather?.kind === 'fog';
  s.zoomCap = danger ? waveCapFor(capBase, pitchWant, fogWave ? HORDE.fogBand[0] - 2 : ZOOM.waveFootprint) : Infinity;
  s.edgeCap = edgeCapFor(capBase, pitchWant);
  const goal = Math.min(want, s.zoomCap, s.edgeCap);
  s.zoomGoal = goal;
  // Vue plafonnée : le bouton − s'estompe ; distance vue, en distance voulue dehors (pour s'approcher depuis elle).
  s.zoomSeen = home ? (goal * ZOOM.base) / ZOOM.refugeBase : goal;
  const limited = goal < want - 1e-6 ? (goal === s.zoomCap ? 'horde' : 'bord') : '';
  if (limited !== s.zoomLimited) { s.zoomLimited = limited; syncZoomButtons(s); }
  s.cameraDist = smoothZoom(s.cameraDist, goal, dt, characters.reduceMotion.matches);
  s.camPitchEff = Math.max(pitchWant, pitchFloor(s.cameraDist, lowPower));
  s.viewRadius = viewRadius(goal, viewAspect, lowPower); // sur la distance visée : on construit avant d'y être
  // Intérieur : la caméra se redresse (de dessus) et se rapproche un peu, en douceur ; elle ne touche ni au zoom voulu ni au tangage gardé.
  const topWant = INTERIOR_DARK && !!s.interior?.entered && !home ? 1 : 0, reduce = characters.reduceMotion.matches;
  const ik = s.interiorK ?? 0;
  s.interiorK = approachK(ik, topWant, dt, { reduce, dur: INTERIOR_CAMERA.ease });
  const ie = s.interiorK * s.interiorK * (3 - 2 * s.interiorK);
  // Bâtiment ouvert : l'écran se dégage (body.indoor), le zoom ne règle plus que la vue du bâtiment, remise à 1 à chaque entrée.
  const indoor = topWant === 1;
  if (indoor !== !!s.indoor) { s.indoor = indoor; s.interiorZoom = 1; syncZoomButtons(s); }
  if (document.body.classList.contains('indoor') !== indoor) document.body.classList.toggle('indoor', indoor);
  // Intérieur : le bâtiment entier est cadré à l'écran s'il tient (la caméra vise son centre), sinon elle suit le joueur à la distance d'avant ;
  // à la sortie le plan est défait, la dernière vue (indoorKeep) finit de s'estomper.
  let aim = s.indoorKeep;
  if (s.interior?.plan && topWant) {
    const plan = s.interior.plan;
    const iv = indoorView(plan, { yaw: alignedYaw(plan.frame, s.cameraYaw), aspect: viewAspect, base: s.cameraDist * (1 - INTERIOR_CAMERA.shrink), zoom: s.interiorZoom ?? 1, cap: Math.min(s.zoomCap, s.edgeCap) });
    const dist = s.indoorKeep?.target > 0 && s.interiorK > 0 ? smoothZoom(s.indoorKeep.target, iv.dist, dt, reduce) : iv.dist;
    aim = s.indoorKeep ??= {};
    aim.target = dist; aim.cx = iv.cx; aim.cz = iv.cz; aim.k = centerWeight(iv.need, dist); aim.need = iv.need; aim.whole = iv.whole;
  } else if (!s.interiorK) aim = s.indoorKeep = undefined;
  const d = aim ? s.cameraDist + (aim.target - s.cameraDist) * ie : s.cameraDist * (1 - INTERIOR_CAMERA.shrink * ie), pitch = s.camPitchEff + (INTERIOR_CAMERA.pitch - s.camPitchEff) * ie;
  s.camView = { dist: d, pitch, need: aim?.need ?? null, whole: aim?.whole ?? null, centered: aim ? aim.k * ie : 0, zoom: s.interiorZoom ?? 1 };
  // Relief : la caméra suit la hauteur du sol sous le point visé, lissée (τ = 0,2 s : pas de sautillement sur les arêtes des
  // triangles du sol), et reste à 2 m au moins au-dessus du sol à sa verticale. Sans relief, tout est à y = 0 comme avant.
  const relief = !!s.grid.terrain?.enabled;
  if (!relief) s.groundY = 0;
  else {
    const g = groundAt(s.grid, at.x, at.z);
    s.groundY = !Number.isFinite(s.groundY) || Math.abs(g - s.groundY) > 6 ? g : s.groundY + (g - s.groundY) * (1 - Math.exp(-dt / 0.2));
  }
  const gy = s.groundY;
  // Intérieur, écran en portrait : la caméra vise un peu devant le joueur, qui descend sous le bandeau du haut et laisse de la place à son cône.
  const lead = viewAspect < 1 ? INTERIOR_CAMERA.lead * ie * d : 0;
  const pull = aim ? aim.k * ie : 0; // part du centrage sur le bâtiment (0 : on suit le joueur)
  const ax = (at.x + Math.sin(s.cameraYaw) * lead) * (1 - pull) + (aim?.cx ?? 0) * pull, az = (at.z + Math.cos(s.cameraYaw) * lead) * (1 - pull) + (aim?.cz ?? 0) * pull;
  // Vue basse (camera-basse.js) : la pose de dessus (d, pitch) glisse vers une pose derrière le personnage, à 3 ou 8 m et à peine
  // au-dessus de l'horizon, selon la part s.lowK (0 : comme avant). La perche se raccourcit devant un mur et la caméra monte d'autant.
  // Les murs ne sont plus découpés (ils le sont pour une caméra de dessus) ; le champ s'élargit, le brouillard suit (fogView.low).
  const lowWant = lowActive(s) ? 1 : 0;
  s.lowK = approachK(s.lowK, lowWant, dt, { reduce });
  if (!!lowWant !== s.lowShown) { s.lowShown = !!lowWant; syncZoomButtons(s); }
  s.lowSteer = lowWant === 1 && s.lowK > 0.5;
  let pose = { dist: d, pitch, fov: FOV_TOP, aim: 1.6, above: 2, short: 0, k: 0 };
  let basse = null;
  if (s.lowK > 0) {
    // Au volant, la caméra recule et monte un peu (s.carK) : la carrosserie ne cache pas la route.
    s.carK = approachK(s.carK ?? 0, s.driving ? 1 : 0, dt, { reduce });
    const wantD = clampBasseDist(s.lowDist, lowPower) + s.carK * BASSE.follow.dist, wantP = s.lowPitch + s.carK * BASSE.follow.pitch;
    const wantH = wantD * Math.cos(wantP);
    s.boomH = boomSmooth(s.boomH, lowWant ? boomLimit(s.grid, at.x, at.z, s.cameraYaw, wantH) : wantH, dt, reduce);
    basse = lowPose({ dist: wantD, pitch: wantP, aspect: camera.aspect, limit: s.boomH });
    pose = blendPose(pose, basse, s.lowK);
  }
  if (Math.abs(camera.fov - pose.fov) > 0.02) { camera.fov = pose.fov; camera.updateProjectionMatrix(); }
  s.camPose = pose;
  camera.position.set(
    ax - Math.sin(s.cameraYaw) * Math.cos(pose.pitch) * pose.dist,
    gy + pose.aim + Math.sin(pose.pitch) * pose.dist,
    az - Math.cos(s.cameraYaw) * Math.cos(pose.pitch) * pose.dist,
  );
  if (relief) camera.position.y = Math.max(camera.position.y, groundAt(s.grid, camera.position.x, camera.position.z) + pose.above);
  const ahead = pose.short * BASSE.lookAhead; // perche raccourcie : le regard passe devant le personnage
  camera.lookAt(ax + Math.sin(s.cameraYaw) * ahead, gy + pose.aim, az + Math.cos(s.cameraYaw) * ahead);
  cutaway.player.value.set(at.x, gy + 1.2, at.z);
  cutaway.camera.value.copy(camera.position);
  cutaway.radius.value = CUT_RADIUS * (1 - pose.k);
  // Brouillard : même voile autour du joueur à toute distance, ramené devant le premier sol non construit visible. Le
  // trou le plus proche est rattrapé tout de suite et ne se relâche qu'en douceur (τ = 0,3 s). Au refuge, la caméra vise
  // le bâtiment alors que le monde est construit autour du joueur : l'écart est retiré du rayon couvert.
  s.coveredFog = s.covered < s.coveredFog ? s.covered : s.coveredFog + (s.covered - s.coveredFog) * (1 - Math.exp(-dt / 0.3));
  if (Math.abs(s.covered - s.coveredFog) < 0.01) s.coveredFog = s.covered; // posé : le brouillard n'est plus recalculé
  const off = Math.hypot(at.x - p.x, at.z - p.z);
  fogView.dist = d; fogView.pitch = pitch; fogView.aspect = viewAspect; fogView.radius = s.viewRadius;
  fogView.covered = s.coveredFog - off;
  fogView.low = pose.k; fogView.danger = danger;
  if (basse) { fogView.lowDist = basse.dist; fogView.lowPitch = basse.pitch; fogView.lowFov = basse.fov; }
  atmosphere.setView(fogView);
  atmosphere.seeSky(camera);

  // Joueur et zombies : marche, coups, éclairs, ombres de contact ; puis petite secousse de caméra
  // quand un coup porte ou qu'un zombie mord (aucune en mouvement réduit). Au refuge, le joueur est caché.
  // Vue basse : le personnage disparaît quand la perche est si courte que son dos remplirait l'écran (dos au mur).
  for (const m of playerMeshes) m.visible = !p.hidden && !s.driving && !(pose.k > 0.5 && pose.dist < 1.5);
  document.body.classList.toggle('driving', !!s.driving);
  // Volant à l'écran (téléphone) : il tourne avec le braquage.
  const steerDeg = s.driving ? Math.round((s.driving.steer ?? 0) * 100) : 0;
  if (steerDeg !== wheelDeg) { wheelDeg = steerDeg; wheelEl?.style.setProperty('--steer', String(steerDeg / 100)); }
  s.sightAt = INTERIOR_DARK && s.interior?.entered ? interiorView.shadow.lightAtWorld : null; // zombies dans le noir : cachés
  const shotPose = tirView.pose();
  characters.sync(s, dt, camera, atmosphere.state.daylight, { shot: shotPose });
  tirView.update(dt, p, s.grid?.terrain?.enabled ? s.grid : null);
  effectsView.update(dt, { weather: s.weather, daylight: atmosphere.state.daylight, ground: s.grid?.terrain?.enabled ? (x, z) => groundAt(s.grid, x, z) : null });
  camera.position.add(characters.shake);
  // Champ de la caméra, pour placer la horde hors écran à l'image suivante.
  camera.updateMatrixWorld();
  frustumMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(frustumMatrix);

  // Boussole et roue des gestes sont centrées sur le personnage, qui descend dans l'image en vue basse (variable CSS --anchor-dy).
  s.anchorDy = 0;
  if (pose.k > 0) {
    anchorAt.set(at.x, gy + 1, at.z).project(camera);
    s.anchorDy = Math.round(pose.k * (((1 - anchorAt.y) / 2) * window.innerHeight - window.innerHeight / 2));
  }
  if (s.anchorDy !== anchorShown) {
    anchorShown = s.anchorDy;
    document.documentElement.style.setProperty('--anchor-dy', `${anchorShown}px`);
  }
  // Vue basse : flèches sur le bord de l'écran vers les zombies que le champ ne montre pas.
  if (pose.k > 0.6 && !r.inside && !p.hidden && !s.ended) {
    flancs.update(flankAlerts({ x: p.x, z: p.z, yaw: s.cameraYaw, half: halfFovH(pose.fov, camera.aspect), zombies: s.director.zombies }), window.innerWidth, window.innerHeight);
  } else flancs.clear();
  // Noms des rues et des lieux : dehors seulement (ni au refuge ni dans un bâtiment), choisis cinq fois par seconde.
  if (nomsOn && !s.indoor && !r.inside && !p.hidden && !s.ended && s.store.source === 'tiles') {
    nomsWait -= dt;
    if (nomsWait <= 0) {
      nomsWait = 0.2;
      nomsList = pickNames(s.store, p.x, p.z, { prev: nomsKeys });
      nomsKeys = new Set();
      const relief = !!s.grid.terrain?.enabled;
      for (const n of nomsList) { nomsKeys.add(n.key); n.y = (relief ? groundAt(s.grid, n.x, n.z) : 0) + n.h; }
    }
    const nw = window.innerWidth, nh = window.innerHeight;
    if (performance.now() - nomsAvoidAt > 1000) { nomsAvoidAt = performance.now(); nomsAvoid = nomsAvoidRects(); }
    noms.update(nomsList, (n) => {
      nomsPoint.set(n.x, n.y, n.z).project(camera);
      if (nomsPoint.z > 1 || nomsPoint.z < -1) return null;
      nomsXY.x = ((nomsPoint.x + 1) / 2) * nw; nomsXY.y = ((1 - nomsPoint.y) / 2) * nh;
      return nomsXY;
    }, nw, nh, nomsAvoid);
  } else { noms.clear(); nomsWait = 0; }
  syncBase(s, dt);
  propsView.update(dt);
  if (onlineOn) {
    const t0 = DEBUG ? performance.now() : 0;
    syncOthers(s, dt);
    if (DEBUG) othersMs = performance.now() - t0;
  }
}

// Refuge (ouvertures, drapeau), sac perdu, caisse orpheline et leurre dans la scène : relus quand ils changent.
function syncBase(s, dt) {
  const r = s.refuge, b = r.base;
  const a = b ? r.anchor() : null;
  // Bâtiment du refuge chargé : mât sur le toit réellement dessiné (pan ou toit plat), pas sur la hauteur gardée
  // dans la sauvegarde (périmée pour une partie d'avant les hauteurs déduites) ; la clé change à son arrivée.
  const bi = a ? s.store.buildingIds?.get(b.id) : undefined;
  const bld = bi === undefined ? null : s.store.buildings[bi] ?? null;
  const key = a ? `${b.id}|${a.x.toFixed(1)}|${a.z.toFixed(1)}|${bld ? 1 : 0}` : '';
  if (key !== s.viewBase) {
    s.viewBase = key;
    s.viewVersion = -1;
    s.viewInside = undefined;
    const door = a ? r.openingsWorld()[0] : null;
    const roof = !a ? 0 : bld ? roofTop(bld, a.x, a.z) ?? b.height : b.height;
    // Relief : le refuge est posé sur le terrain comme son bâtiment (plancher à la porte) ; ouvertures et drapeau le suivent.
    const floor = a && bld && s.grid.terrain?.enabled ? buildingFloor(bld, (x, z) => groundAt(s.grid, x, z)).floor : 0;
    baseView.setBase(a ? { x: a.x, z: a.z, roofHeight: roof, floor, doorX: door?.ax ?? a.x, doorZ: door?.az ?? a.z } : null);
    s.chimney = a ? { x: a.x + 0.9, y: roof + floor + 0.6, z: a.z + 0.3 } : null;
  }
  if (a && r.version !== s.viewVersion) {
    s.viewVersion = r.version;
    baseView.setOpenings(r.openingsWorld());
  }
  if (r.inside !== s.viewInside) {
    s.viewInside = r.inside;
    baseView.setInside(r.inside);
  }
  const bag = save.dropBag;
  const bagKey = bag ? `${bag.lat},${bag.lon}` : '';
  if (bagKey !== s.viewBag) {
    s.viewBag = bagKey;
    baseView.setBag(bag ? s.store.proj.toLocal(bag.lat, bag.lon) : null);
  }
  const oc = save.orphanChest;
  const ocKey = oc ? `${oc.lat},${oc.lon}` : '';
  if (ocKey !== s.viewOrphan) {
    s.viewOrphan = ocKey;
    baseView.setOrphan(oc ? s.store.proj.toLocal(oc.lat, oc.lon) : null);
  }
  baseView.update(dt, { night: s.isNight });
  // Feu de camp aménagé au refuge : un filet de fumée monte du toit, poussé par le vrai vent ; seulement tant que le refuge est proche.
  const smoking = !!s.chimney && !!b?.upgrades?.includes('feu') && Math.hypot(s.chimney.x - s.player.x, s.chimney.z - s.player.z) < 160;
  effectsView.fx.setSource('refuge-cheminee', smoking ? { kind: 'cheminee', ...s.chimney, rate: 1.6 } : null);
  syncHabitants(s, dt);
}

// Habitants sauvés, debout devant la porte du refuge : seulement dans une ville à sauver, jamais dans un intérieur ouvert
// (le noir y cache le dehors). La porte est relue quand le refuge ou ses ouvertures changent.
function syncHabitants(s, dt) {
  const r = s.refuge;
  const count = s.city && r.base && !s.interior ? habitantCount(r.base) : 0;
  if (!habitantsView) {
    if (!count) return;
    habitantsView = createHabitantsView({ scene, characters, labelRoot: $('others-labels') });
  }
  const dk = `${s.viewBase}|${r.version}`;
  if (dk !== s.habDoorKey) {
    s.habDoorKey = dk;
    const d = r.openingsWorld()[0];
    s.habDoor = d ? { x: d.x, z: d.z, nx: d.nx, nz: d.nz } : null;
  }
  s.habInfo ??= {
    count: 0, door: null, player: s.player,
    free: (x, z) => isFree(s.grid, x, z),
    ground: (x, z) => (s.grid?.terrain?.enabled ? groundAt(s.grid, x, z) : 0),
  };
  s.habInfo.count = count;
  s.habInfo.door = s.habDoor;
  habitantsView.sync(s.habInfo, camera, dt);
}

// ---------- Interface ----------
// Le HUD (jauges, sac, boutons, boussole, bandeau, notifications) est dans hud.js ; ici, le bandeau des conditions
// et la pastille de quête, relus quand ils changent.
const nbsp = (text) => text.replace(/\s/g, ' ');

// Valeur du bandeau de conditions : icône facultative, texte, mention « forcé » (masquée sur téléphone).
function wxSpan(cls, text, iconName = '', iconTitle = '', forced = '') {
  const el = document.createElement('span');
  el.className = cls;
  if (iconName) el.innerHTML = icons.icon(iconName, { size: 14, title: iconTitle });
  el.append(text);
  if (forced) {
    const f = document.createElement('span');
    f.className = 'wx-forced';
    f.textContent = forced;
    el.append(f);
  }
  return el;
}

function renderConditions() {
  const s = session;
  if (!s) return;
  const w = s.weather;
  const mode = $('time-mode').value;
  const time = mode === 'live' ? localTimeLabel(new Date(), w.utcOffsetSeconds) : mode === 'day' ? '12 h 00' : 'nuit';
  $('place').textContent = s.place.area ? `${s.place.name} · ${s.place.area}` : s.place.name;
  icons.setIcon($('weather-icon'), icons.weatherIcon(w.kind, { night: s.isNight }), { title: w.label });
  const next = dayChangeText(s);
  $('weather-line').replaceChildren(
    wxSpan('wx-temp', `${Math.round(w.temperature)} °C`),
    wxSpan('wx-label', w.label),
    wxSpan('wx-wind', `${Math.round(w.windKmh ?? 0)} km/h`, 'vent', 'Vent'),
    wxSpan('wx-time', nbsp(time), s.isNight ? 'lune' : 'soleil', s.isNight ? 'Nuit' : 'Jour', mode === 'live' ? '' : mode === 'day' ? '(forcé)' : '(forcée)'),
    ...(next ? [wxSpan('wx-next', nbsp(next))] : []),
    // « · 1 survivant autour », « · 3 survivants autour » ; rien à 0.
    ...(s.aroundShown ? [wxSpan('wx-around', `· ${s.aroundShown} survivant${s.aroundShown > 1 ? 's' : ''} autour`)] : []),
  );
  const streets = s.store.source === 'tiles'
    ? `<span class="live">Rues réelles</span> OpenStreetMap via OpenFreeMap, ${nbsp(s.store.buildings.length.toLocaleString('fr-FR'))} bâtiments chargés${s.streaming ? ' · chargement…' : ''}`
    : '<span class="warn">Rues générées</span> (cartes injoignables)';
  // Relief demandé : réel (sources à citer) ou indisponible (sol plat, comme sans relief).
  const rt = s.store.terrain;
  const relief = !rt ? ''
    : rt.enabled ? `<div><span class="live">Relief réel</span> ${DEM_ATTRIBUTION.replace('Relief : ', '')}, départ à ${nbsp(`${rt.ref} m`)}</div>`
      : '<div><span class="warn">Relief indisponible</span> (sol plat)</div>';
  // Hauteurs et toits réels des bâtiments suisses (suisse.js) : la source se cite (données ouvertes swisstopo).
  const swiss = [s.store.swissCount ? 'swissBUILDINGS3D' : '', s.store.vegCount ? 'swissSURFACE3D, swissALTI3D' : '', s.store.swissCount || s.store.vegCount ? 'swissIMAGE' : ''].filter(Boolean);
  const bati = swiss.length ? `<div><span class="live">${s.store.swissCount ? (s.store.vegCount ? 'Bâtiments et arbres suisses' : 'Bâtiments suisses') : 'Arbres suisses'}</span> ${swiss.join(', ')} © swisstopo</div>` : '';
  const meteo = w.source === 'live'
    ? `<span class="live">Météo en direct</span> Open-Meteo, relevée à ${nbsp(localTimeLabel(new Date(w.fetchedAt), w.utcOffsetSeconds))}`
    : w.source === 'forced' ? '<span class="warn">Météo forcée</span> pour le test' : '<span class="warn">Météo réelle indisponible</span>';
  $('data-line').innerHTML = `<div>${streets}</div>${bati}${relief}<div>${meteo}</div>`;
  const mods = $('mods');
  mods.replaceChildren(...(s.mods.notes.length ? s.mods.notes : ['Conditions calmes : aucun effet particulier']).map((n) => {
    const li = document.createElement('li');
    li.textContent = n;
    return li;
  }));
  const quest = $('quest');
  const q = s.quest;
  if (q) {
    const second = q.stage !== 'toPickup';
    // « Étape 1 sur 2 · » est masqué sur téléphone (les pips le montrent), mais reste lu par les lecteurs d'écran.
    const step = document.createElement('span');
    step.className = 'stage-step';
    step.textContent = `Étape ${second ? 2 : 1} sur 2 · `;
    $('quest-stage').replaceChildren(step, second ? 'Livrer' : 'Récupérer');
    $('quest-text').textContent = second ? `Livre ${q.item} ${placeWith('à', q.dropoff)}.` : questText(q);
    quest.classList.toggle('stage-2', second);
    quest.classList.remove('explore', 'city');
    // Étape franchie (cargaison récupérée) : bandeau « Objectif mis à jour ».
    if (s.hudQuest === q && s.hudStage === 'toPickup' && q.stage === 'toDropoff') announceObjective();
    s.hudQuest = q;
    s.hudStage = q.stage;
  } else {
    // Sans mission : trouver un refuge (première mission), ou explorer en attendant d'en choisir une au refuge.
    const g = s.goal;
    const dusk = s.dayChange?.toNight ? ` La nuit tombe à ${localTimeLabel(new Date(s.dayChange.at), w.utcOffsetSeconds)}.` : '';
    // En expédition (refuge à plus de 1 500 m), les missions sont au refuge : on dit comment s'installer ici, le mot du
    // bouton en tête (une seule ligne sur téléphone à l'horizontale).
    const away = !g && !!s.refuge?.base && s.store.source === 'tiles' && !s.home;
    // Ville à sauver : son nom, son niveau et l'objectif du moment (flèche et distance quand il a un lieu).
    const ct = !g && s.city ? city.questText(s) : null;
    $('quest-stage').textContent = g ? missionLine(g) : ct ? ct.stage : away ? 'Expédition' : 'Exploration';
    $('quest-text').textContent = g ? `${questText(g)}${dusk}`
      : ct ? ct.text
        : away ? "Déménager ici : fouille un bâtiment pour t'y installer."
          : s.refuge?.base && s.store.source === 'tiles' ? 'Pas de mission en cours : choisis-en une avec « Missions » au refuge.'
            : 'Pas de quête disponible ici. Explore la ville et survis.';
    quest.classList.remove('stage-2');
    quest.classList.toggle('explore', !ct);
    quest.classList.toggle('city', !!ct);
    s.hudQuest = null;
  }
}

// « nuit dans 1 h 34 » le jour, « jour dans 5 h 10 » la nuit, « pas de nuit aujourd'hui » ; rien à l'heure forcée.
function dayChangeText(s) {
  if (s.dayChange === undefined) return '';
  if (!s.dayChange) return s.isNight ? '' : "pas de nuit aujourd'hui";
  return `${s.dayChange.toNight ? 'nuit' : 'jour'} dans ${durationLabel(s.dayChange.at - Date.now())}`;
}

function nextFrame() {
  return new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
}

// Sauvegarde : autre onglet (lecture seule, carte avec « Reprendre ici ») ou stockage plein (toast unique).
// Au menu, la ligne de la sauvegarde montre le motif.
function onSaveExternal(e) {
  renderSaveLine();
  const playing = session?.player && !$('hud').classList.contains('hidden');
  // L'autre page a écrit mais n'est plus là (cachée, fermée, plantée) alors que celle-ci est à l'écran : elle reprend la main
  // toute seule, sans carte ni choix à faire (save.js, présence des pages).
  if (e.type === 'other-gone' || (e.type === 'other-tab' && e.alive === false && e.visible)) {
    // Trace de la décision (console, pour comprendre une reprise inattendue : état de la présence au moment où elle part).
    try { console.info('[sauvegarde] autre page absente', JSON.stringify({ e: e.type, kind: e.kind ?? null, keepLive: !!e.keepLive, unsaved: !!e.unsaved, previous: previousLife, presence: localStorage.getItem(PRESENCE_KEY), conflict: saveStore.conflict, now: Date.now() })); } catch { /* trace seulement */ }
    // Des changements non enregistrés (fin d'une fabrication) et l'autre page a plus joué : recharger leur ferait
    // perdre ces changements, écraser la partie de l'autre serait pire. La carte laisse le choix (la partie reste à l'écran).
    // Autrement la reprise écrit la partie de l'écran (keepLive) ou relit celle de l'autre (rien à perdre).
    const lossy = !!e.unsaved && !e.keepLive && e.kind !== 'own';
    const at = saveStore.conflict?.savedAt;
    const detail = `${e.type}, ${e.kind ?? 'type inconnu'}${e.unsaved ? ', changements non enregistrés' : ''}${Number.isFinite(at) ? `, l'autre page a écrit il y a ${Math.round((Date.now() - at) / 1000)} s` : ''}`;
    if (!lossy && handOver(!!e.keepLive, e.kind === 'own', detail)) return;
  }
  // Stockage plein, territoire non enregistré ou allégé : un toast (une fois), le motif reste dans la ligne de la sauvegarde.
  if (e.type === 'full' || e.type === 'companion-full' || e.type === 'compacted' || e.type === 'dropped') {
    if (playing) toast(e.message, 6, 'danger');
    return;
  }
  if ((e.type !== 'other-tab' && e.type !== 'other-gone') || !playing) return;
  // Trace de la carte (console) : ce que la page savait de l'autre au moment où elle s'ouvre.
  try { console.info('[sauvegarde] carte autre page', JSON.stringify({ e: e.type, kind: e.kind ?? null, presence: localStorage.getItem(PRESENCE_KEY), conflict: saveStore.conflict, previous: previousLife, now: Date.now() })); } catch { /* trace seulement */ }
  showTakeOverCard();
}

// Lecture seule parce qu'une autre page a écrit la partie : la carte « Reprendre ici » peut être rouverte (rappel
// « Non sauvegardé » du HUD), et le menu garde le bouton.
function otherTab() {
  return saveStore.readOnly && saveStore.reason === SAVE_MESSAGES.otherTab;
}

// « L'autre page a sauvegardé il y a 12 s » : de quoi reconnaître une page oubliée.
function otherPageLine() {
  const at = saveStore.conflict?.savedAt;
  if (!Number.isFinite(at)) return '';
  const ms = Math.max(0, Date.now() - at);
  return `L'autre page a sauvegardé il y a ${ms < 60000 ? `${Math.round(ms / 1000)}\u00a0s` : durationLabel(ms)}.`;
}
// Ce que la page sait de l'autre (save.js, judge), dit simplement : de quoi la retrouver et la fermer.
const OTHER_PAGE_KIND = {
  visible: 'Elle est à l\'écran : ferme-la, ou reprends ici.',
  reload: 'Elle vient de recharger le jeu.',
  own: 'C\'est ta propre page, avant son rechargement.',
  gone: 'Elle est en arrière-plan ou fermée.',
  third: 'Une autre page est aussi à l\'écran.',
  unknown: 'On ne sait pas si elle est encore ouverte : peut-être une ancienne version du jeu.',
};
function otherPageKind() {
  return OTHER_PAGE_KIND[saveStore.otherPage?.kind] ?? '';
}

// Carte en partie : « Reprendre ici » relit la sauvegarde, recharge la page et relance la partie tout de suite (RESUME_KEY) ;
// « Jouer sans sauvegarder » garde cet écran, sans rien enregistrer.
function showTakeOverCard() {
  showCard({
    title: 'Partie ouverte ailleurs', tone: 'warn',
    lines: [
      ['Cette partie est ouverte dans un autre onglet.', otherPageLine(), otherPageKind()].filter(Boolean).join(' '),
      'Reprendre ici : tu continues avec la partie sauvegardée, l\'autre onglet s\'arrête.',
      'Jouer sans sauvegarder : rien n\'est enregistré tant que tu restes ainsi.',
    ],
    buttons: [{ id: 'take', label: SAVE_MESSAGES.takeOver, primary: true }, { id: 'close', label: 'Jouer sans sauvegarder' }],
  }, (id) => { if (id === 'take') takeOver({ resume: true }); }, { escape: 'close' });
}

// « Reprendre ici » : relit la sauvegarde, reprend la main et recharge la page. `resume` (carte en partie) : la page
// rechargée relance aussitôt la partie, sans repasser par le menu.
// `relaunch` : { why, detail } d'une reprise que le joueur n'a pas demandée ; la page rechargée la dit sur la carte « Partie relancée ».
function takeOver({ resume = false, keepLive = false, relaunch = null } = {}) {
  const res = saveStore.takeOver({ keepLive });
  if (res.ok) {
    if (resume) {
      try { sessionStorage.setItem(RESUME_KEY, encodeResume(session?.seasonLevel ?? null, seasonNet?.slot ?? 1)); } catch { /* sans stockage de session : retour au menu */ }
      if (relaunch) { try { sessionStorage.setItem(RELAUNCH_KEY, encodeRelaunch(relaunch.why, relaunch.detail)); } catch { /* cause perdue, la console l'a */ } }
    }
    reloadClean();
    return;
  }
  const why = res.error ?? saveStore.reason ?? 'Reprise impossible';
  if (session && !$('hud').classList.contains('hidden')) toast(why, 5, 'danger');
  renderSaveLine();
}

// « Reprendre ici » sans carte : la partie sauvegardée par l'autre page est relue et la page recharge ; en partie, elle relance
// aussitôt la partie (au même niveau en saison). Ce que cette page n'avait pas encore écrit (2 s au plus) est abandonné, sauf
// si elle a continué à jouer en lecture seule (`keepLive`) : alors c'est sa partie, celle de l'écran, qui est écrite.
// Garde-fou : deux pages à l'écran qui se croiraient seules ne se reprennent pas la main en boucle ; une même page ne le fait
// qu'une fois par minute, sinon la carte « Partie ouverte ailleurs » reste. Rend vrai si la reprise est partie.
const HANDOVER_KEY = 'earthlife.handover';
const HANDOVER_GAP_MS = 60000;
const HANDOVER_OWN_GAP_MS = 5000; // l'écriture vient de la vie précédente de cet onglet : pas de page à se disputer la main
let handingOver = false;
function handOver(keepLive = false, own = false, detail = '') {
  if (handingOver) return true;
  let last = 0;
  try { last = Number(sessionStorage.getItem(HANDOVER_KEY)) || 0; } catch { /* sans stockage de session : pas de garde-fou */ }
  if (Date.now() - last < (own ? HANDOVER_OWN_GAP_MS : HANDOVER_GAP_MS)) return false;
  try { sessionStorage.setItem(HANDOVER_KEY, String(Date.now())); } catch { /* idem */ }
  handingOver = true;
  try {
    takeOver({
      resume: !!(session?.player && !$('hud').classList.contains('hidden')), keepLive,
      relaunch: { why: 'Une autre page du jeu avait écrit ta partie puis avait disparu : cette page a repris la main toute seule.', detail },
    });
  } finally {
    handingOver = false;
  }
  return true;
}

// Changer la météo ou l'heure depuis le menu s'applique à la reprise.
$('weather-mode').addEventListener('change', () => session && applyConditions());
$('time-mode').addEventListener('change', () => session && applyConditions());

// ---------- Jeu à plusieurs : branchements (spécification 7.4) ----------

// Butin : hasard du jeu, ou suite fixée par debug.lootSeed (tests).
let lootRand = Math.random;
function seededRand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Directions des flèches lointaines (secteur 0 = nord, sens horaire), pour le toast.
const SECTOR_WORDS = ['au nord', 'au nord-est', "à l'est", 'au sud-est', 'au sud', 'au sud-ouest', "à l'ouest", 'au nord-ouest'];
const FAR_TOAST_MS = 10 * 60 * 1000;
const farToasted = new Map(); // secteur → heure du dernier toast
// Secteur → dernière image où un survivant y était en vue (150 m au plus) : celui qui passe 150 m en s'éloignant
// n'annonce pas « Un survivant à environ 150 m ».
const nearSeen = new Array(8).fill(-Infinity);
const NEAR_SEEN_MS = 3000;
const arrowAlpha = new Map(); // sid → alpha à l'image précédente (un alpha qui baisse : survivant qui s'efface)
const RING_M = 60;            // cercle du bord de la zone privée tracé à moins de 60 m
const TAP_PICK_M = 30;

// others-view.js (Three.js et DOM) n'est chargé qu'en ligne : le jeu solo ne le télécharge jamais.
let othersViewLoading = false;
function ensureOthersView() {
  if (othersView || othersViewLoading) return;
  othersViewLoading = true;
  import('./others-view.js').then((m) => {
    othersView = m.createOthersView({ scene, characters, labelsRoot: $('others-labels'), lowPower, avoid: () => hud.blockers() });
    if (session) session.flagsDirty = true;
  }).catch((err) => console.warn('Autres survivants : affichage indisponible', err?.message ?? err));
}

// Carte « Jouer à plusieurs » au premier passage (santé du serveur correcte, aucun choix rangé). On attend la
// santé 1,5 s au plus : le chargement du monde n'attend jamais le serveur.
async function onlineChoice() {
  await Promise.race([online.ready(), new Promise((r) => setTimeout(r, 1500))]);
  if (!online.needsChoice()) return;
  const refused = online.status === 'invite';
  await new Promise((resolve) => {
    const info = showCard(onlineChoiceCard({ invite: online.inviteRequired || refused, inviteRefused: refused }), (id, code) => {
      online.choose(id === 'on', typeof code === 'string' ? code.trim() : undefined);
      renderOnlineMenu();
      resolve();
    }, { escape: 'off' });
    // Carte remplacée par une autre sans réponse : le départ n'attend pas indéfiniment (elle reviendra au prochain).
    const watch = setInterval(() => { if (cardInfo !== info) { clearInterval(watch); resolve(); } }, 500);
  });
}

// Départ, reprise au même endroit ou nouveau lieu : de nouveau visible des autres (la ville de secours suspend).
function onlineEnter(s) {
  if (!onlineOn) return;
  const ll = playerLatLon(s);
  online.enter({ lat: ll.lat, lon: ll.lon, source: s.store.source });
  s.zone = null;
  s.flagsDirty = true;
  s.ring = null;
  othersView?.setRing(null, s.store.proj);
}

// À chaque image : zone privée du moment, puis position partagée (débit limité par online.js, rien en zone privée).
function syncOnline(s) {
  const p = s.player;
  const ll = playerLatLon(s);
  s.zone = zoneStatus(zones, ll.lat, ll.lon, s.zone?.kind ?? 'public');
  let flags = 0;
  if (p.running && !s.refuge.inside) flags |= FLAGS.run;
  if (s.refuge.inside) flags |= FLAGS.inside;
  if (p.carrying) flags |= FLAGS.carrying;
  if (performance.now() < s.downUntil) flags |= FLAGS.down;
  online.pose({ lat: ll.lat, lon: ll.lon, yaw: p.yaw, flags, zone: s.zone.kind });
  // Compte « autour » du bandeau des conditions : relu quand il change.
  const n = online.around();
  if (n !== s.aroundShown) {
    s.aroundShown = n;
    renderConditions();
  }
}

// Roue des gestes et toucher sur la vue (input.js), avant l'image de jeu.
function onlineInput(s, inp) {
  if (inp.gesture !== null) {
    if (online.gesture(inp.gesture)) othersView?.bubble(0, inp.gesture);
    else toast('Geste impossible pour l\'instant', 1.5);
  }
  if (!inp.pick || !othersView || card.isOpen() || s.ended) return;
  const sid = othersView.pick(inp.pick.x, inp.pick.y, camera);
  if (sid === null || sid === undefined) return;
  // Survivant touché à 30 m ou moins : sa carte, et pas de coup dans le vide.
  const o = s.othersNow.find((x) => x.sid === sid);
  if (o) {
    const at = s.store.proj.toLocal(o.lat, o.lon);
    if (Math.hypot(at.x - s.player.x, at.z - s.player.z) > TAP_PICK_M + 2) return;
  }
  inp.attack = false;
  openSurvivor(sid, o?.name ?? null);
}

// Survivants, drapeaux et cercle de la zone privée dans la scène.
// Un survivant dans un bâtiment (son intérieur est le sien) n'est vu qu'à la porte : silhouette sur le pas de la porte, jamais
// dedans.
function placeOther(l) {
  const s = session;
  if (!s?.grid) return;
  const bi = buildingAt(s.grid, l.x, l.z);
  if (bi === null) return;
  const d = interior.doorOf(s.store.buildings[bi]);
  if (d) { l.x = d.ox; l.z = d.oz; }
}

function syncOthers(s, dt) {
  const list = online.others(frameNow);
  s.othersNow = list;
  if (!othersView) return;
  othersView.sync(list, s.store.proj, camera, dt, atmosphere.state.daylight, s.player, placeOther);
  if (s.flagsDirty) {
    s.flagsDirty = false;
    // Son propre refuge garde son drapeau bleu (le serveur ne le renvoie pas, exclu ici aussi).
    othersView.setFlags(online.refuges(), s.store, save.base?.id ?? null);
  }
  const ring = ringZone(s);
  if (ring !== s.ring) {
    s.ring = ring;
    othersView.setRing(ring, s.store.proj);
  }
}

// Zone dont le bord est à moins de 60 m du personnage (dedans ou dehors), seulement quand le jeu en ligne joue.
function ringZone(s) {
  if (!zones.length || online.status === 'seul' || online.status === 'off') return null;
  const ll = playerLatLon(s);
  let best = null, bestD = RING_M;
  for (const z of zones) {
    const d = Math.abs(zoneMeters(ll.lat, ll.lon, z.cLat, z.cLon) - z.r);
    if (d < bestD) { best = z; bestD = d; }
  }
  return best;
}

// Flèches vers les autres : précises de 25 à 150 m (les plus proches), puis secteurs lointains (point à 60 m dans
// la direction du secteur, distance arrondie à 50 m par le serveur). 3 au plus ; toast une fois par secteur et 10 min.
// Jamais vers un survivant en couronne anonyme (FLAGS.crown, posé par le serveur : spec 3.1 et 6.6), ni vers un
// survivant qui s'efface : au passage des 150 m, la flèche précise cède sa place à la lointaine, sans doublon.
function survivorArrows(s) {
  const p = s.player;
  const me = playerLatLon(s);
  const out = [];
  const near = [];
  for (const o of s.othersNow) {
    const prev = arrowAlpha.get(o.sid);
    arrowAlpha.set(o.sid, o.alpha);
    if (o.alpha <= 0) continue;
    const at = s.store.proj.toLocal(o.lat, o.lon);
    const d = Math.hypot(at.x - p.x, at.z - p.z);
    if (d <= 150) nearSeen[sectorOf(me, o)] = frameNow;
    if ((o.flags & FLAGS.crown) || (prev !== undefined && o.alpha < prev)) continue;
    if (d >= NEAR_ARROW && d <= 150) near.push({ x: at.x, z: at.z, d });
  }
  if (arrowAlpha.size > 2 * s.othersNow.length + 8) {
    const live = new Set(s.othersNow.map((o) => o.sid));
    for (const sid of arrowAlpha.keys()) if (!live.has(sid)) arrowAlpha.delete(sid);
  }
  near.sort((a, b) => a.d - b.d);
  for (const n of near.slice(0, 3)) out.push({ kind: 'survivor', x: n.x, z: n.z, near: false, label: `${Math.round(n.d / 5) * 5}${' '}m` });
  for (const f of online.far()) {
    if (out.length >= 3) break;
    const v = frontVector((f.sector * Math.PI) / 4);
    out.push({ kind: 'survivor', x: p.x + v.x * 60, z: p.z + v.z * 60, near: false, label: `≈${' '}${f.band}${' '}m` });
    const last = farToasted.get(f.sector);
    if (last === undefined || frameNow - last > FAR_TOAST_MS) {
      farToasted.set(f.sector, frameNow);
      // Quelqu'un était en vue dans ce secteur (ou un voisin) il y a moins de 3 s : c'est lui qui s'éloigne.
      const seen = [0, 1, 7].some((k) => frameNow - nearSeen[(f.sector + k) % 8] < NEAR_SEEN_MS);
      if (!seen) toast(`Un survivant à environ ${f.band} m, ${SECTOR_WORDS[f.sector] ?? ''}`.trim(), 4);
    }
  }
  return out.slice(0, 3);
}

// Pastille du HUD (annexe A) : { text, icon, tone }.
function onlinePill(s) {
  const st = online.status;
  if (st === 'off') return null;
  const text = onlineStatusText(st, s);
  const tone = st === 'en-ligne' ? 'ok' : st === 'zone' || st === 'couronne' ? 'zone'
    : ['hors-ligne', 'seul', 'secours'].includes(st) ? 'off' : 'warn';
  // Tout va bien et personne autour : sur téléphone en portrait, la pastille se tait (index.html, data-quiet).
  return { text, icon: tone === 'zone' ? 'bouclier' : 'antenne', tone, quiet: st === 'en-ligne' && !online.around() };
}

function onlineStatusText(st, s = session) {
  switch (st) {
    case 'en-ligne': {
      const n = online.around();
      return n ? `En ligne · ${n} survivant${n > 1 ? 's' : ''} autour` : 'En ligne · personne autour';
    }
    case 'lent': return 'En ligne · lent';
    case 'couronne': return 'Près de chez toi · anonyme';
    case 'connexion': return 'Connexion…';
    case 'hors-ligne': {
      const ms = online.retryIn();
      return ms === null ? 'Hors ligne' : `Hors ligne · nouvel essai dans ${Math.max(1, Math.ceil(ms / 1000))} s`;
    }
    case 'seul': return 'Seul';
    case 'zone': {
      const m = s?.zone?.kind === 'private' ? Math.max(10, Math.ceil(s.zone.exitM / 10) * 10) : null;
      return m === null ? 'Zone privée · hors ligne' : `Zone privée · hors ligne · ${m} m pour en sortir`;
    }
    case 'maintenance': return 'Maintenance du jeu en ligne';
    case 'perime': return 'Mets le jeu à jour : recharge la page';
    case 'autre-onglet': return account.state === 'in' ? ACCOUNT_TEXTS.onlineElsewhere : 'Partie en ligne ouverte dans un autre onglet';
    case 'complet': return "Jeu en ligne complet : tu joues seul pour l'instant";
    case 'secours': return 'Hors ligne : ville de secours';
    case 'invite': return "Code d'invitation demandé";
    default: return '';
  }
}

function onOnlineStatus() {
  const live = LIVE.has(online.status);
  input.setWheel(live);
  document.body.classList.toggle('online-live', live);
  renderOnlineMenu();
  city.syncSeason();
}

// Bloc en ligne du menu : interrupteur, ligne d'état, boutons (annexe A). Caché sans jeu en ligne ; « Mes zones
// privées » reste proposé dès qu'une zone existe.
function renderOnlineMenu() {
  menuOnlineAt = frameNow;
  readZones();
  const zbtn = $('zones-open');
  if (zbtn) {
    zbtn.hidden = !zones.length;
    setText($('zones-label'), `Mes zones privées (${zones.length})`);
  }
  const block = $('online-block');
  if (!block) return;
  block.hidden = !onlineOn;
  $('help-online')?.toggleAttribute('hidden', !onlineOn);
  if (!onlineOn) return;
  const st = online.status;
  const live = LIVE.has(st);
  const toggle = $('online-toggle');
  if (toggle) toggle.checked = !['seul', 'off'].includes(st);
  let line = '';
  if (live) {
    const parts = [st === 'lent' ? 'En ligne · lent' : 'En ligne'];
    if (Number.isInteger(online.worldCount) && online.worldCount >= 2) parts.push(`${online.worldCount} survivants dans le monde`);
    if (online.me?.name) parts.push(`tu es ${online.me.name}`);
    line = parts.join(' · ');
  } else if (st === 'seul') line = 'Tu joues seul';
  else if (st !== 'off') line = onlineStatusText(st);
  setText($('online-line'), line);
  const left = online.me?.left;
  const rename = $('online-rename');
  if (rename) rename.disabled = !live || left === 0;
  const mute = $('online-mute');
  if (mute) {
    mute.setAttribute('aria-pressed', String(online.muted()));
    setText($('online-mute-label'), online.muted() ? 'Rétablir les gestes' : 'Couper les gestes');
  }
  accountUi?.render();
  renderFriendsMenu();
}

function setText(el, text) {
  if (el && el.textContent !== text) el.textContent = text;
}

// Message du bloc en ligne au menu (les toasts n'existent qu'en partie).
function setOnlineNote(text, warn = false) {
  const n = $('online-note');
  if (!n) return;
  n.textContent = text;
  n.hidden = !text;
  n.classList.toggle('warn', !!warn);
}

async function renameOnline() {
  const btn = $('online-rename');
  if (btn) btn.disabled = true;
  const name = await online.rename();
  setOnlineNote(name ? `Nouveau surnom : ${name}` : "Pas de nouveau nom pour l'instant (3 par jour, en ligne seulement)", !name);
  renderOnlineMenu();
}

// Partager le jeu et inviter un ami (src/partage.js) : le bloc est sur la feuille du menu, jamais sur la barre du haut de l'écran de
// jeu. « Inviter ici » a besoin d'un personnage.
function renderShareMenu() {
  const invite = $('share-invite');
  if (invite) invite.hidden = !session?.player;
  const hello = $('invite-note');
  if (hello) hello.hidden = !arrivedByInvite || !!session;
}

function setShareNote({ text, warn }) {
  const n = $('share-note');
  if (!n) return;
  n.textContent = text;
  n.hidden = !text;
  n.classList.toggle('warn', !!warn);
}

async function shareGame() {
  const url = gameUrl(location);
  setShareNote(shareNote(await shareLink(navigator, { title: SHARE_TEXTS.title, text: SHARE_TEXTS.game, url }), { url }));
}

// « Inviter ici » : lien de la position du personnage, arrondie à 50 m ; jamais depuis une zone privée ni depuis la couronne
// anonyme (section 3.3). La feuille de partage s'ouvre dans le même geste, sans attente avant l'appel.
async function inviteHere() {
  const s = session;
  if (!s?.player) return;
  readZones();
  const ll = playerLatLon(s);
  // Serveur local de test (?server=) gardé, pour inviter un second onglet.
  const url = inviteUrl({ base: gameUrl(location), lat: ll.lat, lon: ll.lon, zones, server: serverParam && onlineOn ? serverParam : null });
  if (!url) {
    setShareNote({ text: SHARE_TEXTS.privateZone, warn: true });
    return;
  }
  setShareNote(shareNote(await shareLink(navigator, { title: SHARE_TEXTS.title, text: SHARE_TEXTS.invite, url }), { url, invite: true }));
}

// « Mes amis » (src/amis.js) : une amitié passe par un compte ; tout se fait en cartes ouvertes depuis le menu. Le bouton n'existe
// que si le serveur a des comptes ; sans compte connecté, la carte propose d'en ouvrir un.
function renderFriendsMenu() {
  const block = $('friends-block');
  if (block) block.hidden = !onlineOn || account.state === 'off';
  // Invitation reçue par lien : proposée dès que le menu est là (un tour de boucle plus tard : la carte ne se pose pas au milieu d'un rendu).
  if (friendWait.get() && !friendOffered) setTimeout(offerPendingFriend, 0);
  // Où sont mes amis : relu au menu toutes les 20 s (voir pollFriends).
  if (block && !block.hidden) pollFriends();
}

// Où sont mes amis (étape 2) : la liste d'amis (relue au plus toutes les 2 min, ou sur demande) et leur présence (toutes les 20 s au menu,
// jamais en partie, jamais onglet caché). Les repères d'amis de la carte du menu et la carte « Mes amis » s'en servent.
function resetFriendsLive() {
  Object.assign(friendsLive, { friends: [], where: {}, pending: null, listAt: 0, whereAt: 0 });
  picker.setFriendPins?.([]);
}

function refreshFriendPins() {
  picker.setFriendPins?.(account.state === 'in' ? friendPins(friendsLive.friends, friendsLive.where, seasonCityOf) : []);
}

// Relit la présence (et la liste si `list`). → { ok } ou le refus de la liste. Un seul appel à la fois ; un échec garde ce qu'on savait.
async function loadFriends({ list = true } = {}) {
  const live = friendsLive;
  while (live.busy) await new Promise((r) => setTimeout(r, 50));
  live.busy = true;
  try {
    const [l, w] = await Promise.all([list ? account.friends('list') : null, account.friends('where')]);
    if (l?.ok) Object.assign(live, { friends: l.friends ?? [], max: l.max ?? FRIEND_RULES.max, pending: l.pending ?? null, listAt: Date.now() });
    if (w.ok) { live.where = whereMap(w.where); live.whereAt = Date.now(); }
    refreshFriendPins();
    return l ?? w;
  } finally {
    live.busy = false;
  }
}

function pollFriends() {
  const live = friendsLive;
  const now = Date.now();
  if (live.busy || account.state !== 'in' || document.visibilityState === 'hidden' || $('menu').classList.contains('hidden')
    || now - live.whereAt < FRIEND_POLL_MS) return;
  const list = now - live.listAt > FRIEND_LIST_MS;
  if (!list && !live.friends.length) { live.whereAt = now; return; }          // pas d'amis : rien à demander avant la prochaine lecture de la liste
  live.whereAt = now;                                                          // pas de nouvel essai avant 20 s, même en cas d'échec
  loadFriends({ list });
}

// Repère d'ami touché sur la carte : sa fiche s'il est seul à cet endroit, sinon la liste.
function friendPinTapped(gid) {
  const pin = friendPins(friendsLive.friends, friendsLive.where, seasonCityOf).find((p) => p.id === gid);
  const f = pin?.fids.length === 1 ? friendsLive.friends.find((x) => x.fid === pin.fids[0]) : null;
  if (f) showFriend(f); else showFriends();
}

// Montre une carte d'amis (marquée, pour ne pas en ouvrir une seconde par-dessus) ; Échap ferme.
function friendsShow(spec, onButton) {
  const info = showCard(spec, onButton, { escape: 'close' });
  info.friends = true;
  return info;
}

async function showFriends(note = '', warn = false) {
  if (account.state !== 'in') {
    friendsShow(needAccountCard(), (id) => { if (id === 'account') accountUi?.open('login'); });
    return;
  }
  const r = await loadFriends();
  if (!r.ok) {
    if (r.code === 'session') { friendsShow(needAccountCard(), (id) => { if (id === 'account') accountUi?.open('login'); }); return; }
    friendsShow(friendsCard({ friends: [], note: friendErrorText(r.code, r.retryMs), warn: true }), friendsButtons([]));
    return;
  }
  const { where, max, pending } = friendsLive;
  const friends = orderFriends(friendsLive.friends, where);
  await depot.poll();                                                          // dépôts qui t'attendent : une ligne de la carte
  friendsShow(friendsCard({ friends, where, cityOf: seasonCityOf, max, pending, note, warn, nowMs: Date.now(), deposits: depot.waiting() }), friendsButtons(friends));
}

function friendsButtons(friends) {
  return (id) => {
    if (id === 'invite') { makeFriendCode(); return; }
    if (id === 'enter') { enterFriendCode(); return; }
    const m = /^([fj])(\d+)$/.exec(id);
    const f = m ? friends[Number(m[2])] : null;
    if (!f) return;
    if (m[1] === 'j') goToFriend(f); else showFriend(f);
  };
}

function showFriend(f, note = '') {
  const w = friendsLive.where[f.fid];
  friendsShow(friendCard({ ...f, w, cityOf: seasonCityOf, note }), async (id) => {
    if (id === 'back') { showFriends(); return; }
    if (id === 'join') { goToFriend(f); return; }
    if (id === 'remove') {
      const r = await account.friends('remove', { fid: f.fid });
      friendsLive.listAt = 0;
      showFriends(r.ok ? 'Ami retiré.' : friendErrorText(r.code, r.retryMs), !r.ok);
    } else if (id === 'block') {
      friendsShow(blockCard(f.nm), async (bid) => {
        if (bid !== 'block') { showFriend(f); return; }
        const r = await account.friends('block', { fid: f.fid });
        friendsLive.listAt = 0;
        showFriends(r.ok ? 'Ami bloqué : vous ne vous verrez plus.' : friendErrorText(r.code, r.retryMs), !r.ok);
      });
    }
  });
}

// « Rejoindre » : en saison, la ville de l'ami est choisie dans le salon (le bouton du salon dit alors où l'on va, et prévient si l'on
// quitte sa ville) ; en partie libre, la carte va à son lieu arrondi (~55 m). Rien n'est lancé : le joueur appuie lui-même. La position
// vient de la dernière lecture (au plus 20 s) ; l'ami a pu bouger, le serveur ne montre jamais d'où il est depuis une zone privée.
function goToFriend(f) {
  const t = joinTarget(friendsLive.where[f.fid], seasonCityOf);
  if (!t) { showFriend(f, "Cet ami n'est plus joignable pour le moment."); return; }
  if (t.kind === 'season') {
    if (!city.selectCity(t.level, t.key)) showFriend(f, 'Ton niveau est choisi pour la saison : il ne change plus. Cet ami joue à un autre niveau.');
    return;
  }
  document.querySelector('#menu-tabs [data-tab="libre"]')?.click();
  picker.setPlace({ lat: t.lat, lon: t.lon, name: `Près de ${Array.isArray(f.nm) ? nameOf(f.nm) : 'ton ami'}`, area: '' });
}

// « Inviter un ami » : un nouveau code (l'ancien est remplacé), envoyé en lien par la feuille de partage du téléphone, sinon copié.
async function makeFriendCode() {
  const r = await account.friends('code');
  if (!r.ok || !r.friendCode) { showFriends(friendErrorText(r.code, r.retryMs), true); return; }
  const code = r.friendCode;
  const link = friendLink(gameUrl(location), code);
  const spec = inviteCard({ code, expiresMs: r.expiresMs, nowMs: Date.now() });
  const again = () => friendsShow(spec, async (id) => {
    if (id === 'back') { showFriends(); return; }
    if (id === 'copy') {
      try { await navigator.clipboard.writeText(showFriendCode(code)); toast('Code copié', 2, 'success'); } catch { /* copie refusée : le code reste affiché */ }
      again();
    } else if (id === 'share') {
      const out = await shareLink(navigator, { title: FRIEND_TEXTS.title, text: FRIEND_TEXTS.invite, url: link });
      if (out === 'failed') { again(); return; }
      showFriends(out === 'copied' ? 'Lien copié : colle-le dans une conversation.' : out === 'shared' ? "Invitation envoyée." : '');
    }
  });
  again();
}

// « J'ai un code » : saisie d'un code d'ami reçu.
function enterFriendCode(value = '', error = '') {
  friendsShow(enterCodeCard({ value, error }), async (id, typed) => {
    if (id === 'back') { showFriends(); return; }
    if (id !== 'add') return;
    const code = normFriendCode(typed ?? '');
    if (!code) { enterFriendCode(typed ?? '', "Ce n'est pas un code d'ami : il a 8 signes, comme ABCD-EFGH."); return; }
    joinFriend(code, (error2) => enterFriendCode(typed ?? '', error2));
  });
}

async function joinFriend(code, onError) {
  const r = await account.friends('join', { code });
  if (r.ok) {
    friendWait.clear();
    friendsShow(addedCard(r.friend ?? {}), (id) => { if (id === 'list') showFriends(); });
    return;
  }
  if (r.code === 'session') { friendsShow(needAccountCard({ invited: true }), (id) => { if (id === 'account') accountUi?.open('login'); }); return; }
  if (r.code === 'ami-code') friendWait.clear();
  onError(friendErrorText(r.code, r.retryMs));
}

// Code reçu par lien : proposé au menu, une fois, dès qu'un compte est ouvert (sinon, la carte propose d'en ouvrir un).
function offerPendingFriend() {
  const code = friendWait.get();
  if (!code || friendOffered || !onlineOn || account.state === 'off' || card.isOpen() || accountUi?.isOpen() || $('menu').classList.contains('hidden')) return;
  if (account.state === 'code') return;                                     // adresse à confirmer : ça attend la connexion
  friendOffered = true;
  if (account.state !== 'in') {
    friendsShow(needAccountCard({ invited: true }), (id) => {
      if (id === 'account') { friendOffered = false; accountUi?.open('login'); }
    });
    return;
  }
  friendsShow(acceptCard(), (id) => {
    if (id === 'decline') { friendWait.clear(); return; }
    if (id === 'accept') joinFriend(code, (msg) => enterFriendCode(showFriendCode(code), msg));
  });
}

// « Mes statistiques » : les compteurs de la partie (save.profile) ; la carte met le jeu en pause le temps de la lecture.
function showStats() {
  // En saison, les points de la saison jouée sont relus d'abord (une autre saison les remet à zéro).
  const season = !!session?.city?.season;
  if (season) skillSet(session);
  showCard(statsCard(save.profile, { nowMs: Date.now(), mode: season ? 'season' : 'free', seasonId: season ? session.seasonId : null }), null, { escape: 'close' });
}
$('stats-open')?.addEventListener('click', () => showStats());

// « Voir mes données » (droit d'accès, section 6.8) : le surnom est recomposé ici, jamais lu comme un texte du réseau.
// Connecté à un compte : la vue du compte d'abord (spécification des comptes, 6.2), puis l'identité rattachée.
async function showMyData() {
  setOnlineNote('Lecture de tes données…');
  const signedIn = account.state === 'in';
  const r = signedIn ? await account.me() : null;
  const data = signedIn ? (r.ok ? r.account?.player ?? null : null) : await online.showMe();
  setOnlineNote('');
  // Session perdue pendant la lecture : la note du compte le dit, pas de carte.
  if (signedIn && !r.ok && r.code === 'session') return;
  const name = data && Array.isArray(data.nm) ? nameOf(data.nm) : null;
  const id = typeof data?.refuge === 'string' ? data.refuge : null;
  const refuge = !id ? '' : id === save.base?.id ? `ton refuge (${kindLabel(save.base.kind)})` : 'un autre bâtiment';
  const view = signedIn && r.ok ? r.account : null;
  showCard(myDataCard(view ? null : (signedIn ? null : data), { name, refuge, account: view, local: { savedMs: save.savedAt, readOnly: saveStore.readOnly } }), null, { escape: 'close' });
}

function askErase() {
  showCard(eraseCard(), async (id) => {
    if (id !== 'erase') return;
    setOnlineNote('Suppression…');
    const ok = await online.eraseMe();
    setOnlineNote(ok ? ONLINE_TEXTS.erased : 'Suppression impossible : réessaie quand le jeu est en ligne', !ok);
    renderOnlineMenu();
  }, { escape: 'cancel' });
}

// « Mes zones privées » : une ligne par zone, avec « Retirer ».
function showZones() {
  readZones();
  showCard(zonesCard(zones), (id) => {
    const i = Number(/^z(\d+)$/.exec(id)?.[1]);
    if (!Number.isInteger(i)) return;
    picker.setZones(removeZone(picker.getZones(), i));
    zonesUpdated();
    if (zones.length) showZones();
  }, { escape: 'close' });
}

// Copie des zones de picker.js, relue là où elle sert (menu, départ, « Mes zones privées ») : le nom du quartier
// arrive après la zone (recherche inverse), et une autre page peut avoir changé la liste (picker.show la relit).
function readZones() {
  const next = picker.getZones();
  const shape = (list) => list.map((z) => `${z.cLat},${z.cLon},${z.r}`).join(';');
  const moved = shape(next) !== shape(zones);
  zones = next;
  if (moved) online.zonesChanged();
}

// Zones changées (« Autour de moi », « Protéger ce lieu », retrait) : le refuge partagé est réévalué.
function zonesUpdated() {
  zones = picker.getZones();
  online.zonesChanged();
  renderOnlineMenu();
}

// Alerte de suivi : carte discrète avec « Masquer » ; une carte déjà ouverte : simple toast.
function showFollow(sid) {
  if (!session?.player || $('hud').classList.contains('hidden')) return;
  if (card.isOpen()) { toast(ONLINE_TEXTS.follow, 5, 'danger'); return; }
  showCard(followCard(), (id) => { if (id === 'hide') hideSurvivor(sid); });
}

function hideSurvivor(sid) {
  if (online.hide(sid)) toast('Vous ne vous verrez plus.', 3, 'success');
  else toast('Hors ligne : réessaie plus tard', 2);
}

// Carte d'un survivant touché à 30 m ou moins : « Masquer », « Signaler » (3 motifs), « Fermer ».
function openSurvivor(sid, name) {
  showCard(survivorCard({ name }), (id) => {
    if (id === 'hide') hideSurvivor(sid);
    else if (id === 'report') {
      showCard(reportCard(), (rid) => {
        const r = Number(/^r([123])$/.exec(rid)?.[1]);
        if (!r) return;
        if (online.report(sid, r)) toast(ONLINE_TEXTS.reportThanks, 3, 'success');
        else toast('Hors ligne : réessaie plus tard', 2);
      }, { escape: 'cancel' });
    }
  }, { escape: 'close' });
}

// Commandes de test (?debug=1) : objets, horloge de nuit, vague, horde, téléportation, décor, blessure, journal
// des apparitions de horde et temps de logique par image.
const debug = DEBUG ? {
  give(counts) {
    const sv = session?.survivor;
    if (!sv) return null;
    for (const [k, n] of Object.entries(counts ?? {})) if (ITEMS[k] && n > 0) sv.inventory[k] = (sv.inventory[k] ?? 0) + Math.floor(n);
    saveStore.markDirty();
    return { ...sv.inventory };
  },
  // Horloge de nuit jouée à `sec` secondes, sur la clé de la nuit en cours (forcée ou réelle).
  nightClock(sec) {
    const s = session;
    if (!s) return null;
    const h = save.horde;
    const b = save.base;
    const key = $('time-mode').value === 'night' ? `forcee-${s.sessionStart}` : nightKey(Date.now(), utcOffsetFor(b, s.weather, b?.lon ?? playerLatLon(s).lon));
    Object.assign(h, { nightKey: key, t: sec });
    return { ...h };
  },
  // La prochaine vague part à l'image suivante (de nuit).
  forceWave() {
    const next = clockTargets(save.horde) ?? { wave: HORDE.waveAt };
    return debug.nightClock(next.wave - 0.5);
  },
  // Tue la part `part` de la horde vivante ; le reste quitte la scène (vague finie aussitôt), sauf avec keep.
  killHorde(part = 1, { keep = false } = {}) {
    const s = session;
    if (!s) return 0;
    const alive = s.director.zombies.filter((z) => z.horde && !z.dead);
    const n = Math.round(alive.length * Math.max(0, Math.min(1, part)));
    alive.slice(0, n).forEach((z) => { z.health = 0; z.dead = 0.001; });
    if (!keep) s.director.removeWhere((z) => z.horde && !z.dead);
    return n;
  },
  teleport(x, z) {
    const s = session;
    if (!s) return null;
    if (s.refuge.inside) {
      s.refuge.inside = false;
      s.player.hidden = false;
      panel.close();
    }
    cancelAction(s);
    interior.close(s, { instant: true });
    Object.assign(s.player, { x, z, vx: 0, vz: 0 });
    s.loader.ensureAround(x, z, PREFETCH_RADIUS);
    s.chunks.buildAll(x, z);
    return { x, z };
  },
  // Trajets entre stations : réseau lu dans les tuiles chargées, et ajout de voies et de stations (essais).
  transit() {
    const s = session;
    if (!s) return null;
    const net = networkOf(s.store);
    return {
      lines: [...net.lines.values()].map((l) => ({ id: l.id, mode: l.mode, title: lineTitle(net, l.id), stations: l.stations.map((st) => st.name) })),
      stations: net.stations.map((st) => ({ id: st.id, name: st.name, x: st.x, z: st.z, entrances: st.entrances.length, lines: st.lines })),
      action: s.action ? { id: s.action.id, t: s.action.t, time: s.action.time } : null,
    };
  },
  addTransit(tracks, stops) {
    if (!session) return null;
    addFeatures(session.store, { buildings: [], roads: [], water: [], waterLines: [], areas: [], zones: [], pois: [], tracks, stops });
    return session.store.transitRev;
  },
  props: (kind) => session?.chunks.props(kind) ?? [],
  // Ce qui se cueille ou se puise dans les morceaux construits (baie, champi, legume, puits), et la saison du monde.
  recolte: (kind) => session?.chunks.recolte(kind) ?? [],
  season: () => worldSeason,
  // Hauteur du sol (relief) au point, et pente lissée du joueur.
  groundAt: (x, z) => (session ? groundAt(session.grid, x, z) : 0),
  grade: () => session?.player?.grade ?? 0,
  // Relief : état (actif, référence, tuiles d'altitude) et altitude réelle au joueur.
  terrain() {
    const t = session?.store.terrain;
    if (!t) return { requested: false, enabled: false };
    const p = session.player;
    return { requested: true, ...t.info(), here: t.enabled ? t.absoluteAt(p.x, p.z) : 0 };
  },
  hurt(n) {
    const p = session?.player;
    if (!p) return null;
    p.health = Math.max(0, p.health - n);
    p.hurt = 0.35;
    return p.health;
  },
  // Embuscades (façade) et zombies qui logent dans un bâtiment : `rate` multiplie leur probabilité (0 : aucun, par défaut en essai), `force` impose le nombre de zombies (0 à 2).
  ambush({ rate = ambushRate, force = null } = {}) {
    ambushRate = rate;
    ambushForce = force;
    return { rate: ambushRate, force: ambushForce };
  },
  // Intérieur ouvert : bâtiment, pièce du joueur, durée de construction du plan (ms) et pièces à fouiller (nom, meuble, fouillée ?).
  interior() {
    const s = session, it = s?.interior;
    if (!it) return null;
    const { plan, b } = it;
    const rooms = plan.rooms.filter((r) => r.searchable).map((r) => {
      const f = plan.furn[r.search];
      return { i: r.i, slot: r.slot, name: r.name, x: f.x, z: f.z, done: interior.roomDone(s, b, plan, r.slot) };
    });
    return {
      id: b.id, index: it.index, entered: it.entered, buildMs: it.buildMs, total: plan.total, room: interior.roomAtPlayer(s), rooms,
      entry: { x: plan.entry.ox, z: plan.entry.oz, ix: plan.entry.ix, iz: plan.entry.iz, nx: plan.entry.nx, nz: plan.entry.nz }, status: interior.status(s, b, plan),
      // Vue de dessus et noir : ouverture de la caméra (0 à 1) et du noir (open), tangage et distance vus, noir ouvert, éclairement au joueur et à 6 m derrière lui.
      top: { k: s.interiorK ?? 0, open: interiorView.opening, pitch: s.camView?.pitch ?? null, dist: s.camView?.dist ?? null, yaw: s.cameraYaw, dark: interiorView.shadow.active,
        need: s.camView?.need ?? null, whole: s.camView?.whole ?? null, centered: s.camView?.centered ?? 0, zoom: s.camView?.zoom ?? 1, want: s.zoomWant,
        lit: interiorView.shadow.lightAtWorld(s.player.x, s.player.z), behind: interiorView.shadow.lightAtWorld(s.player.x - Math.sin(s.player.yaw) * 6, s.player.z - Math.cos(s.player.yaw) * 6) },
    };
  },
  spawnLog: () => session?.refuge.spawnLog.slice() ?? [],
  // Tirage du butin fixé (scénario O5) : graine entière, ou null pour revenir au hasard.
  lootSeed(seed) {
    lootRand = Number.isInteger(seed) ? seededRand(seed) : Math.random;
    return Number.isInteger(seed);
  },
  // Jeu en ligne : état lisible (aucun jeton, aucune position), zone du moment, survivants affichés.
  online: () => ({ ...(online.debug() ?? {}), status: online.status, me: online.me, around: online.around(), far: online.far(),
    zone: session?.zone?.kind ?? null, others: session?.othersNow?.length ?? 0, view: !!othersView }),
  // Caméra de jeu (tests d'acceptation : apparitions de horde projetées à l'écran).
  camera: () => camera,
  // Zoom : distance voulue et réelle, tangage effectif, rayon construit et rayon sans trou, plafonds de l'alerte et du
  // bord du monde, distance visée, vue plafonnée, aspect effectif, visibilité selon le temps et brouillard.
  view() {
    const s = session;
    if (!s) return null;
    return {
      want: s.zoomWant, dist: s.cameraDist, pitch: s.camPitchEff, radius: s.viewRadius, covered: s.covered, coveredFog: s.coveredFog,
      cap: s.zoomCap, edgeCap: s.edgeCap, goal: s.zoomGoal, limited: s.zoomLimited,
      aspect: viewAspect, visibility: atmosphere.state.visibility, fog: { near: scene.fog.near, far: scene.fog.far },
      basse: {
        mode: s.viewMode, k: s.lowK, dist: s.lowDist, pitch: s.lowPitch, boom: s.boomH, steer: s.lowSteer, idle: s.lookIdle,
        pose: s.camPose ? { dist: s.camPose.dist, pitch: s.camPose.pitch, fov: s.camPose.fov, k: s.camPose.k } : null,
        fov: camera.fov, cutRadius: cutaway.radius.value,
      },
    };
  },
  // Vue basse : choix (true : basse, false : de dessus), avec now la caméra y est tout de suite ; dist, pitch et yaw au choix.
  basse(on, { now = true, dist, pitch, yaw } = {}) {
    const s = session;
    if (!s) return null;
    s.viewMode = on ? 'basse' : 'dessus';
    viewPrefs.mode = s.viewMode;
    if (Number.isFinite(dist)) s.lowDist = clampBasseDist(dist, lowPower);
    if (Number.isFinite(pitch)) s.lowPitch = clampBassePitch(pitch);
    if (Number.isFinite(yaw)) s.cameraYaw = yaw;
    if (now) s.lowK = lowActive(s) ? 1 : 0;
    syncViewButton(s);
    syncZoomButtons(s);
    return debug.view();
  },
  // Distance voulue (bornée à l'appareil) ; avec now, la caméra y est tout de suite (le tangage suit à l'image suivante).
  zoom(d, { now = false } = {}) {
    const s = session;
    if (!s) return null;
    s.zoomWant = clampZoom(d, lowPower);
    if (now) s.cameraDist = s.zoomWant;
    syncZoomButtons(s);
    return debug.view();
  },
  // Livraison vers les lieux du quartier, démarrée tout de suite ; renvoie sa cible.
  quest() {
    const s = session;
    if (!s?.player) return null;
    startMission(s, planDelivery(s.store.pois, { x: s.player.x, z: s.player.z }));
    return s.quest ? currentTarget(s.quest) : null;
  },
  // Commandes de l'image en cours (copie).
  input: () => ({ ...input.state, move: { ...input.state.move } }),
  // Carte des environs : coin, taille, étape du garde-fou, repères dessinés (px depuis le centre), cache.
  minimap: () => minimap.state(),
  // Garde-fou relancé tout de suite (sans attendre son tic de 500 ms) ; renvoie l'état.
  minimapFit() {
    minimap.fit();
    return minimap.state();
  },
  // Coin de la carte sur téléphone tactile, comme PHONE_MAP_CORNER ('haut-droite' ou 'bas-gauche'), le temps d'un test ;
  // sans argument, celui de la constante. Renvoie l'état.
  minimapCorner(corner) {
    minimap.setPhoneCorner(corner);
    minimap.fit();
    return minimap.state();
  },
  // HUD figé : ses états forcés par un test (toast, bandeaux, actions) ne sont pas réécrits par hud.render.
  freezeHud(on = true) {
    hudFrozen = !!on;
    return hudFrozen;
  },
  // Nouvel objectif, comme au départ d'une mission : bandeau « Objectif mis à jour » et, sur téléphone en portrait, la fiche
  // de la quête entrouverte quelques secondes.
  announceObjective() {
    announceObjective();
  },
  // Temps par image (ms) : 'step' ou un nombre d'images (600 au plus, 600 par défaut) : logique du jeu et, dans
  // `online`, temps du jeu en ligne ; 'carte' : dessin de la carte des environs, hors reconstruction du cache
  // (rebuild : images où le cache se reconstruisait, et leur tranche). Avec reset, les échantillons lus sont vidés.
  perf(what = 600, { reset = false } = {}) {
    const quant = (list, q) => (list.length ? list[Math.min(list.length - 1, Math.floor(q * list.length))] : 0);
    const stats = (list) => {
      const v = list.slice().sort((a, b) => a - b);
      return { n: v.length, median: quant(v, 0.5), p95: quant(v, 0.95), max: v.length ? v[v.length - 1] : 0 };
    };
    if (what === 'carte') {
      const list = mapSamples.slice();
      if (reset) mapSamples.length = 0;
      const draws = list.filter((t) => t.draw > 0).map((t) => t.draw), jobs = list.filter((t) => t.job > 0).map((t) => t.job);
      return { ...stats(draws), rebuild: stats(jobs) };
    }
    const last = typeof what === 'number' ? what : 600;
    const v = perfSamples.slice(-last).sort((a, b) => a - b);
    const o = onlineSamples.slice(-last).sort((a, b) => a - b);
    if (reset) { perfSamples.length = 0; onlineSamples.length = 0; }
    return { ...stats(v), online: { n: o.length, median: quant(o, 0.5), p95: quant(o, 0.95), mean: o.length ? o.reduce((a, b) => a + b, 0) / o.length : 0 } };
  },
} : undefined;

// Accès pour les tests automatisés.
window.__earthlife = {
  get session() { return session; }, get save() { return save; }, get refuge() { return session?.refuge ?? null; },
  saveStore, picker, renderer, finds, dressing, ...(debug ? { debug, atmosphere, shadowBake: bakeStats, online, input, tirView, effectsView, characters, cars, driveMap, propsView, floreView, groundDetail, son, depot } : {}),
  // Compte (essais, ?debug=1) : état sans session ni adresse, synchronisation immédiate.
  ...(debug ? { account: { debug: () => account.debug(), syncNow: () => account.syncNow(), get state() { return account.state; } } } : {}),
  // Sauver sa ville : le jeu de la ville (écran), la ville de la partie, le territoire et les fiches de communes.
  cityGame: city, get city() { return session?.city ?? null; }, territory: territoryStore, communes,
};
// others-view.js arrive plus tard (import dynamique) : lu à la demande, pas recopié au chargement.
if (debug) Object.defineProperty(window.__earthlife, 'othersView', { get: () => othersView, enumerable: true });
if (debug) Object.defineProperty(window.__earthlife, 'habitantsView', { get: () => habitantsView, enumerable: true });
// Chargement lent : le message « le jeu n'a pas pu se charger » (index.html) a pu s'afficher entre-temps.
if ($('loading').classList.contains('fatal')) setLoading(null);
