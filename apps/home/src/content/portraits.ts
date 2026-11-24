const landscape = { width: 1152, height: 864 } as const;
const portrait = { width: 864, height: 1152 } as const;
const square = { width: 1024, height: 1024 } as const;

export const homePortraits = {
  profile: {
    src: "/spencer_profile_cartoon.jpg",
    alt: "Illustration of Spencer in a black cap, looking surprised",
    ...square,
  },
  couple: {
    src: "/spencer_couple_cartoon.jpg",
    alt: "Illustration of Spencer and his wife standing together",
    ...portrait,
  },
  gym: {
    src: "/spencer_gym_cartoon.jpg",
    alt: "Illustration of Spencer in a gym, glancing to the side",
    ...portrait,
  },
  family: {
    src: "/spencer_family_cartoon.jpg",
    alt: "Illustration of Spencer with his family beside a lake in autumn",
    ...landscape,
  },
  stadium: {
    src: "/spencer_stadium_cartoon.jpg",
    alt: "Illustration of Spencer and his son at a soccer stadium",
    ...landscape,
  },
  fishing: {
    src: "/spencer_fishing_cartoon.jpg",
    alt: "Illustration of Spencer and his son laughing over a fish on a dock",
    ...landscape,
  },
  cardshow: {
    src: "/spencer_cardshow_cartoon.jpg",
    alt: "Illustration of Spencer with his family at a crowded card show",
    ...landscape,
  },
  pumpkin: {
    src: "/spencer_pumpkin_cartoon.jpg",
    alt: "Illustration of Spencer and his wife in a pumpkin patch",
    ...landscape,
  },
  desk: {
    src: "/spencer_desk_cartoon.jpg",
    alt: "Illustration of Spencer working at a laptop at his desk at home",
    ...landscape,
  },
} as const;
