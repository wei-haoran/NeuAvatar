/* Per-film data. Re-check after any film is replaced (see SPEC §2.8):
   STARRED = examples whose film shows "DynaAvatar*" and the footnote.
   PARK_T  = a time (s) at which EVERY film shows five whole bodies on the bright stage (used when autoplay is off). */
window.NEU = {
  N: 10,
  EXAMPLE_LABELS: [
    'Denim jacket and mustard skirt',
    'Floral dress, Tieshankao dance',
    'Black jacket, longer lead-in to the stop',
    'Blue puffer jacket, victory dance',
    'White blouse and rust skirt, street dance',
    'Khaki jacket, Kemusan dance',
    'Black long coat and floral dress',
    'Yellow dress, arm dance',
    'Black cardigan with red flowers',
    'Beige blazer and black dress'
  ],
  STARRED: [6, 10],
  PARK_T: 2.0,
  DEMO_SRC: 'static/videos/NeuAvatar_demo.mp4',
  DEMO_DUR: 92.72,
  CUES: [
    [0.400, 6.030, 'From a single photo, NeuAvatar creates an avatar that is itself a neural dynamical system.'],
    [6.350, 8.590, 'Its motion does not rely on regression:'],
    [9.100, 9.950, 'it relies on'],
    [10.370, 11.490, 'a dynamical state.'],
    [11.800, 17.230, 'From one state, under different driving signals, the system rolls itself out into different futures:'],
    [17.720, 18.430, 'she stops,'],
    [18.720, 19.430, 'keeps moving,'],
    [19.750, 20.820, 'or stands in the wind.'],
    [21.850, 27.260, 'A new external force, such as wind, can be easily added on top of this dynamical system.'],
    [27.670, 30.880, 'Just train the wind, and it integrates naturally into motion.'],
    [37.180, 42.710, "The avatar's response to different wind strengths can validate the realism of our dynamical system:"],
    [43.320, 45.050, 'stronger wind pushes it further;'],
    [45.720, 46.960, 'reversed, the other way.'],
    [48.100, 49.040, 'Then it falls back.'],
    [50.150, 53.840, 'Our model is general: it generalizes across different motions.'],
    [58.670, 61.090, 'It also generalizes across different people.'],
    [79.500, 81.450, 'Our wind model generalizes, too.'],
    [89.200, 92.410, 'Single-image avatars as neural dynamical systems.']
  ]
};
