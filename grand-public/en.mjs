/* THE CONSUMER PAGES, IN ENGLISH (2 January 2027) — content only, written by
   hand, not translated line by line. Template: construire-grand-public.mjs.
   No amount is written here: see fr.mjs. */
export const langue = "en";

const TO = [
  ["cdg-disneyland", "CDG → Disneyland Paris"], ["orly-disneyland", "Orly → Disneyland Paris"],
  ["paris-disneyland", "Paris → Disneyland Paris"], ["beauvais-disneyland", "Beauvais → Disneyland Paris"],
  ["gare-du-nord-disneyland", "Gare du Nord → Disneyland Paris"],
];
export const trajets = TO.map(([c, n]) => [`/en/${c.replace("-disneyland", "-to-disneyland-paris")}-transfer/`, n]);

export const mots = {
  saut: "Skip to content", accueil: "/en/", accueilAria: "Elatransfer — airport transfers in Paris", nav: "Main",
  parRoute: "by road", trajets: "Routes", tarifs: "Prices", vehicules: "Vehicles", autre: "Français", reserver: "Book",
  appeler: "Call", estimer: "Get my price", notes: "Online booking and live&nbsp;support 24/7 · +33&nbsp;7&nbsp;59&nbsp;31&nbsp;24&nbsp;33",
  faq: "Frequently asked questions",
  berline: "Berline", van: "Van", 
  barre: "Book or contact", 
  liens: "Related pages", 
  qui: "Elatransfer is a booking and dispatch service: we receive your request, look for an independent professional chauffeur, confirm the ride and follow it until pick-up. The chauffeur drives under their own professional licence and insurance.",
  quiTitre: "Who arranges your ride", legal: [["cgv", "Terms"], ["privacy", "Privacy"], ["mentions", "Legal notice"]],
  pied: "Elatransfer · Private transfers with a chauffeur in Paris",
  independant: "Elatransfer is independent and not affiliated with Disneyland Paris. The name only describes the destination.",
  autres: [["/en/cdg-airport-transfer-paris/", "CDG airport transfer"], ["/en/orly-airport-transfer-paris/", "Orly airport transfer"], ["/en/beauvais-airport-transfer-paris/", "Beauvais airport transfer"], ["/en/disneyland-paris-airport-transfer/", "Disneyland Paris: overview"]],
  pages: [["/en/routes/", "All routes"], ["/en/paris-transfer-rates/", "Prices"], ["/en/vehicles/", "Vehicles"], ["/en/guides/paris-airport-arrival/", "Guide: landing in Paris"], ["/en/guides/disneyland-with-children/", "Guide: Disneyland with children and luggage"]],
};

const WAIT = ["How long will the chauffeur wait for me?", "Up to 60 minutes after the actual landing if you gave your flight number, and 30 minutes after the agreed time in every other case. That waiting time is included."];

export const pages = [
/* ───────────── THE HUB ───────────── */
{ genre: "hub", id: "en-routes", chemin: "/en/routes/", autre: "/trajets/", photo: "hero-accueil",
  titre: "Paris Transfer Routes: Airports, Stations, Disney | Elatransfer",
  desc: "Paris airports, railway stations, Disneyland: find your route, see its price and book your chauffeur online, with nothing to pay before you travel.",
  nom: "All routes", surtitre: "Paris and the Île-de-France", h1: "Where are you going?",
  lead: "Choose your route. Each page gives the price, what is included and where you meet. Not listed? The booking form works for any address in France.",
  resa: "", wa: "Hello Elatransfer, I am looking for a private transfer in the Paris area.",
  groupes: [
    { h: "To Disneyland Paris", intro: "Five starting points, five pages. From Paris and its stations, you pay a flat fare.", liens: [
      ["/en/paris-to-disneyland-paris-transfer/", "Paris → Disneyland", "Same fare from all twenty districts"],
      ["/en/gare-du-nord-to-disneyland-paris-transfer/", "Gare du Nord → Disneyland", "For Eurostar arrivals"],
      ["/en/cdg-to-disneyland-paris-transfer/", "CDG → Disneyland", "Without going into Paris"],
      ["/en/orly-to-disneyland-paris-transfer/", "Orly → Disneyland", "Orly 1, 2, 3 and 4"],
      ["/en/beauvais-to-disneyland-paris-transfer/", "Beauvais → Disneyland", "The longest of the five"]] },
    { h: "Airports ↔ Paris", intro: "CDG and Orly have a flat fare to Paris. Beauvais is priced by distance.", liens: [
      ["/en/cdg-airport-transfer-paris/", "CDG ↔ Paris", "Every Charles de Gaulle terminal"],
      ["/en/orly-airport-transfer-paris/", "Orly ↔ Paris", "Orly 1 to 4"],
      ["/en/beauvais-airport-transfer-paris/", "Beauvais ↔ Paris", "The airport in the Oise"],
      ["/en/cdg-orly-transfer/", "CDG ↔ Orly", "For a connecting flight"]] },
    { h: "In and around Paris", intro: "From a station, or for a tour of the city.", liens: [
      ["/en/paris-train-station-transfer/", "Paris train stations", "Met as your train arrives"],
      ["/en/paris-private-driver/", "Private driver in Paris", "For your trips in the city"]] }],
  faqs: [
    ["My route is not listed. Can I still book?", "Yes. Enter your pick-up and drop-off in the form: the price appears for any journey within France. For an address abroad or a group of more than 7, the price is confirmed to you afterwards."],
    ["What is the difference between a flat fare and a distance price?", "A flat fare is set in advance between Paris and Orly, CDG or Disneyland. Elsewhere, the price depends on the kilometres. Either way, you read it before you send your request."]],
  communes: [2] },

/* ───────────── VEHICLES ───────────── */
{ genre: "vehicules", id: "en-vehicles", chemin: "/en/vehicles/", autre: "/vehicules/", photo: "",
  titre: "Saloon Car or Van? Our Transfer Vehicles | Elatransfer",
  desc: "A berline for up to 4 passengers or a van for up to 7: how to choose for your group, suitcases and children, and what your booking really guarantees.",
  nom: "Vehicles", surtitre: "Our vehicles", h1: "Berline or van: which one do you need?",
  lead: "“Berline” is French for a saloon car, or sedan. Count your people, then your suitcases. The vehicle is yours alone: nobody else gets in along the way.",
  resa: "", wa: "Hello Elatransfer, I am not sure whether I need a berline or a van.",
  fiches: { berline: ["Berline (saloon car)", "For one traveller, a couple or a small family.", "/photos/vehicule-berline.webp", "Dark saloon car, illustrative photo", 3],
    van: ["Van", "For a family, a group, or a lot of luggage.", "/photos/vehicule-van.webp", "Dark van, illustrative photo", 8],
    berline_eco: ["Berline Éco (saloon car)", "An everyday car, cheaper, on the journeys where Éco is offered.", "/photos/vehicule-berline-eco.webp", "Dark estate car, illustrative photo", 3],
    van_eco: ["Van Éco", "An everyday van, cheaper, on the journeys where Éco is offered.", "/photos/vehicule-van-eco.webp", "Dark van, illustrative photo", 8],
    credits: `Eco photos, background removed: <a href="https://commons.wikimedia.org/wiki/File:Peugeot_508_B_SW_IMG_4195.jpg" rel="noopener">car, Alexander Migl</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license noopener">CC BY-SA 4.0</a>) · <a href="https://commons.wikimedia.org/wiki/File:Ford_Toureno_Custom_I_FL_Agate_Black_(1).jpg" rel="noopener">van, Damian B Oh</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license noopener">CC BY-SA 4.0</a>)`,
    jusqua: "Up to {n} passengers · {b} bags", note: "Photos are illustrative: neither the make nor the model is guaranteed.", des: "From" },
  blocs: [
    { h: "Three questions to decide", intro: "", cartes: [
      ["How many of you?", "Up to 4, a berline is fine. For 5 to 7, you need the van. A baby counts as a passenger."],
      ["How many suitcases?", "Allow 3 bags in a berline and 8 in a van. Four adults with four large suitcases should take the van."],
      ["Anything bulky?", "Double pushchair, folding wheelchair, skis, an instrument: write it in the “Note” field of the form. We check with the chauffeur before confirming."]] },
    { h: "What exactly are you booking?", intro: "A capacity and a level of service, not a model.", cartes: [
      ["Guaranteed", "The number of seats in the category you chose, at the price shown."],
      ["Possible", "Depending on who is available, a vehicle of a higher category at no extra cost."],
      ["Not guaranteed", "The make, the model or the colour."]] },
    { h: "Child seats", intro: "A baby seat or a booster is free of charge, on request: tell us the children’s ages on WhatsApp or by phone as soon as you book, so that we look for a chauffeur who has one.", cartes: [] },
  ],
  faqs: [
    ["How many suitcases fit in a berline?", "Allow 3 bags in a berline and 8 in a van. That is a guide: it depends on the size of your suitcases. Enter your bags in the form, from 0 to 9; if in doubt, take the van or ask us."],
    ["There are eight of us. What should we do?", "Send your request with the real number of passengers. We arrange several vehicles and confirm the price before you commit to anything."],
    ["Will we share the ride with strangers?", "No. This is not a shuttle: the vehicle is reserved for your party."]],
  communes: [5] },

/* ───────────── GUIDE: LANDING IN PARIS ───────────── */
{ genre: "guide", id: "en-guide-arrival", chemin: "/en/guides/paris-airport-arrival/", autre: "/guides/arrivee-aeroport-paris/", photo: "hero-cdg",
  titre: "Landing in Paris: From the Plane to Your Car | Elatransfer",
  desc: "Passport control, baggage, meeting point, fake drivers: what happens between landing and your car at CDG, Orly or Beauvais, step by step and in order.",
  nom: "Guide: landing in Paris", surtitre: "Practical guide", h1: "Landing in Paris: what happens before you reach the car",
  lead: "Between touchdown and the road there are three queues and one meeting. Here is how to get through them calmly, whether you book with us or not.",
  resa: "", wa: "Hello Elatransfer, I am flying to Paris soon and I have a question.",
  blocs: [
    { h: "Before you fly", intro: "Ten minutes the day before prevent most problems.", cartes: [
      ["Write down the right airport", "CDG is north-east, Orly is south, and Beauvais is on its own, in the Oise. “Paris” on a ticket can mean any of the three."],
      ["Write down the terminal", "It is on your ticket and sometimes changes. Check it on the day."],
      ["Get your phone ready", "A plan that works in France, or the airport Wi-Fi. It is how you and your chauffeur reach each other."]] },
    { h: "Once you have landed", intro: "", etapes: [
      ["Switch your phone back on", "Messages from your chauffeur or booking service arrive now."],
      ["Go through passport control", "This applies to flights from outside the Schengen area, including the UK. Waiting times vary a lot through the day."],
      ["Collect your bags", "Screens show the belt for each flight. Something missing? Report it before you leave the baggage hall, and tell your chauffeur."],
      ["Leave through arrivals", "Your chauffeur is just past the doors, holding a sign. Do not head for the car park on your own."]] },
    { h: "Making sure it is your driver", intro: "Strangers sometimes offer rides in the halls. Three checks are enough.", cartes: [
      ["They know your name", "It is on their sign. They should say it, not ask you for it."],
      ["They match your confirmation", "First name, phone number, vehicle: compare before you get in."],
      ["The price is already settled", "A car booked ahead has a known price. Anyone setting it in the hall is not your chauffeur."]] },
    { h: "How much time to allow on the way home", intro: "Start from your airline’s check-in deadline, not from departure time. Take away the journey time shown in the booking form, then a margin for traffic. On weekday mornings and late afternoons, make that margin a wide one.", cartes: [] },
  ],
  faqs: [
    ["My flight was diverted to another airport. What now?", "Call or message your booking service straight away. At Elatransfer, we then look for a new time, depending on the chauffeur’s availability."],
    WAIT],
  communes: [1, 4], liens: ["/en/cdg-airport-transfer-paris/", "/en/orly-airport-transfer-paris/", "/en/beauvais-airport-transfer-paris/"] },

/* ───────────── GUIDE: DISNEYLAND WITH CHILDREN ───────────── */
{ genre: "guide", id: "en-guide-disneyland", chemin: "/en/guides/disneyland-with-children/", autre: "/guides/disneyland-enfants-bagages/", photo: "hero-disney",
  titre: "Getting to Disneyland Paris with Kids and Bags | Elatransfer",
  desc: "RER, TGV or car: how to choose your way to Disneyland Paris with children, a pushchair and suitcases, depending on where you land and where you stay.",
  nom: "Guide: Disneyland with children and luggage", surtitre: "Family guide", h1: "Disneyland Paris with children and suitcases: choosing how to get there",
  lead: "There is no single best way, but there is one for each arrival point. Here is how to decide, including when the answer is not a chauffeur.",
  resa: "aeroport=paris&sens=depart&vers=disneyland", wa: "Hello Elatransfer, I am planning a family stay at Disneyland Paris.",
  blocs: [
    { h: "Start from where you arrive", intro: "It decides more than your budget does.", cartes: [
      ["Staying in Paris, no suitcases", "RER A runs to Marne-la-Vallée–Chessy, at the park gates. Simple and cheap for a day out."],
      ["Landing at CDG", "A direct TGV runs from Terminal 2. If none suits your flight, a car saves you a detour through Paris."],
      ["Landing at Orly", "You have to change in Paris. With a pushchair and two suitcases, a car wins."],
      ["Landing at Beauvais", "There is no simple link. Work out the full cost before you buy that flight."],
      ["Arriving by Eurostar", "From Gare du Nord, expect to change on the RER, or take a car at the Paris flat fare."]] },
    { h: "Where to be dropped off", intro: "“Disneyland” is not precise enough: give the hotel’s name.", cartes: [
      ["A Disney hotel", "They surround the parks, except Davy Crockett Ranch, set apart in the woods: its price may fall outside the flat fare."],
      ["Another hotel or a flat", "Val d’Europe, Serris, Magny-le-Hongre, Bussy…: enter the exact address, because that is what sets the price."],
      ["Straight to the park", "You can, but think of your bags: ask your hotel whether it will hold them until your room is ready."]] },
    { h: "Travelling with young children", intro: "", cartes: [
      ["The seat", "With us, baby seats and boosters are free on request. Give the children’s ages as soon as you book."],
      ["The pushchair", "Count it as a bag, and say if it is a double."],
      ["The space", "A baby takes up a seat. Two adults and three children make five passengers, so you need a van."],
      ["The timing", "After a long flight, aim for the hotel, not the park."]] },
    { h: "Going home", intro: "Book it together with your outbound ride. Work the time back from your flight or train, and meet at the hotel entrance: it is easier than the park’s car park.", cartes: [] },
  ],
  faqs: [
    ["How much is a transfer from Paris?", "{disney:berline} in a berline or {disney:van} in a van, for the whole vehicle and with tolls included, from all twenty arrondissements."],
    ["Can two families book together?", "Yes. Above 7 people, send us the total number: we arrange several vehicles and confirm the price."]],
  communes: [2, 5], liens: ["/en/cdg-to-disneyland-paris-transfer/", "/en/orly-to-disneyland-paris-transfer/", "/en/paris-to-disneyland-paris-transfer/", "/en/beauvais-to-disneyland-paris-transfer/", "/en/gare-du-nord-to-disneyland-paris-transfer/"] },
];
