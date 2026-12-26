import type { WorldId } from '../view/worlds/plan';

interface WorldText {
  /** A name of its own, the same in every language. */
  readonly name: string;
  readonly place: string;
  readonly mood: string;
}

export interface WorldStrings {
  readonly explore: string;
  readonly choose: string;
  readonly runHere: string;
  readonly best: string;
  /** The places in the game are invented. */
  readonly inspired: string;
  readonly worlds: Readonly<Record<WorldId, WorldText>>;
  readonly stamp: string;
  readonly newStamp: string;
  readonly stamps: (earned: number, all: number) => string;
  /** What a stamp costs. */
  readonly toEarn: (coins: number) => string;
  /** After a run that was not enough. */
  readonly missing: (coins: number, place: string) => string;
}

const ms: WorldStrings = {
  stamp: 'Cop diperoleh',
  newStamp: 'Cop baharu',
  stamps: (earned, all) => `${earned} daripada ${all} cop`,
  toEarn: coins => `Kutip ${coins} syiling dalam satu larian`,
  missing: (coins, place) => `${coins} syiling lagi untuk cop ${place}`,
  explore: 'Jelajah Malaysia',
  choose: 'Pilih dunia',
  runHere: 'Lari di sini',
  best: 'Terbaik di sini',
  inspired: 'Diilhamkan oleh',
  worlds: {
    sawah: { name: 'Sawah Sprint', place: 'Kedah', mood: 'Dari stesen kecil ke lautan padi pada waktu pagi.' },
    kampung: { name: 'Kampung Express', place: 'Selangor', mood: 'Rumah kayu, gerai buah dan jalan di bawah pokok kelapa.' },
    metro: { name: 'Metro Rush', place: 'Kuala Lumpur', mood: 'Laluan tinggi di celah menara ketika lampu kota mula menyala.' },
    heritage: { name: 'Heritage Dash', place: 'Melaka', mood: 'Lorong kedai lama, tanglung dan sungai di celah rumah berwarna.' },
    coast: { name: 'Coastal Rush', place: 'Terengganu', mood: 'Laut biru kehijauan, bot nelayan dan wau di atas pantai.' },
    borneo: { name: 'Borneo Adventure', place: 'Sabah', mood: 'Jambatan di celah pucuk rimba, kabus dan gunung besar di hadapan.' },
    penang: { name: 'Penang Street Run', place: 'Pulau Pinang', mood: 'Lorong mural, payung tergantung dan pelabuhan di hujung jalan.' },
    river: { name: 'Sarawak River Trail', place: 'Sarawak', mood: 'Titi kayu di tepi sungai lebar ketika matahari terbit.' }
  }
};

const en: WorldStrings = {
  stamp: 'Stamp earned',
  newStamp: 'New stamp',
  stamps: (earned, all) => `${earned} of ${all} stamps`,
  toEarn: coins => `Collect ${coins} coins in one run`,
  missing: (coins, place) => `${coins} more coins for the ${place} stamp`,
  explore: 'Explore Malaysia',
  choose: 'Choose a world',
  runHere: 'Run here',
  best: 'Your best here',
  inspired: 'Inspired by',
  worlds: {
    sawah: { name: 'Sawah Sprint', place: 'Kedah', mood: 'From a small station into a sea of rice at sunrise.' },
    kampung: { name: 'Kampung Express', place: 'Selangor', mood: 'Wooden houses, fruit stalls and a road under coconut palms.' },
    metro: { name: 'Metro Rush', place: 'Kuala Lumpur', mood: 'A high line between towers while the lights of the city come on.' },
    heritage: { name: 'Heritage Dash', place: 'Melaka', mood: 'A lane of old shops, paper lamps and a river between coloured houses.' },
    coast: { name: 'Coastal Rush', place: 'Terengganu', mood: 'Turquoise sea, fishing boats and kites above the beach.' },
    borneo: { name: 'Borneo Adventure', place: 'Sabah', mood: 'A bridge between treetops, mist and a great mountain ahead.' },
    penang: { name: 'Penang Street Run', place: 'Penang', mood: 'Painted walls, hanging umbrellas and a harbour at the end of the street.' },
    river: { name: 'Sarawak River Trail', place: 'Sarawak', mood: 'A timber walk along a broad river at sunrise.' }
  }
};

export const worldStrings = { ms, en };
