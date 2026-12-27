export interface ExerciseGuide {
  steps: string[];
  commonMistake: string;
}

export const EXERCISE_GUIDES: Record<string, ExerciseGuide> = {
  // Chest
  'ex-bench-press': {
    steps: [
      'Lie flat with eyes under the bar, feet planted firmly, and shoulder blades pinched back.',
      'Grip just wider than shoulders, unrack, and lower the bar smoothly to mid-chest.',
      'Press the bar back up and slightly toward your shoulders until elbows lock out.',
    ],
    commonMistake: 'Flaring elbows out to 90° or bouncing the bar off your chest.',
  },
  'ex-incline-db-press': {
    steps: [
      'Set the bench to 30° and hold dumbbells above your shoulders with wrists stacked.',
      'Lower the bells under control until upper arms are slightly below chest level.',
      'Drive up along a gentle arc without clanking the dumbbells together.',
    ],
    commonMistake: 'Setting the bench too upright (45°–60°), turning it into a shoulder press.',
  },
  'ex-db-bench-press': {
    steps: [
      'Kick the dumbbells up onto your chest, plant your feet, and retract your shoulders.',
      'Lower the dumbbells outside your chest with elbows around a 45° angle.',
      'Press straight up to full extension while squeezing your chest at the top.',
    ],
    commonMistake: 'Dropping the weights too fast or losing wrist neutrality at the bottom.',
  },
  'ex-push-ups': {
    steps: [
      'Place hands slightly wider than shoulders and form a straight line from head to heels.',
      'Lower your chest toward the floor while keeping elbows angled about 45°.',
      'Push the floor away firmly until arms are straight without sagging your hips.',
    ],
    commonMistake: 'Letting your lower back sag or flaring elbows straight out to the sides.',
  },
  'ex-diamond-push-ups': {
    steps: [
      'Form a diamond under your chest with index fingers and thumbs touching.',
      'Brace your core and lower your sternum toward your hands with elbows close.',
      'Press smoothly back to lockout, focusing on triceps and inner chest tension.',
    ],
    commonMistake: 'Letting hips pike upward or cutting the range of motion short.',
  },
  'ex-plyo-push-ups': {
    steps: [
      'Set up in a strong push-up plank with hands planted slightly outside shoulders.',
      'Lower swiftly under control to load your chest, shoulders, and triceps.',
      'Explode upward so your hands leave the floor, then absorb the landing into the next rep.',
    ],
    commonMistake: 'Landing with locked elbows or collapsing your lower back on impact.',
  },
  'ex-cable-fly': {
    steps: [
      'Set pulleys near chest height, grab handles, and step forward into a staggered stance.',
      'Keep a slight soft bend in your elbows and open arms wide until chest stretches.',
      'Sweep handles together in front of your sternum and squeeze for one second.',
    ],
    commonMistake: 'Bending elbows deeply and turning the fly into a heavy chest press.',
  },
  'ex-chest-dips': {
    steps: [
      'Support yourself on parallel bars with straight arms and lean your torso slightly forward.',
      'Lower until your upper arms reach parallel or just below, keeping shoulders packed down.',
      'Press upward smoothly back to the top without letting shoulders shrug.',
    ],
    commonMistake: 'Dropping too deep into an uncomfortable shoulder stretch under fatigue.',
  },
  'ex-machine-chest-press': {
    steps: [
      'Adjust the seat so handles align with your mid-chest and keep your back flat on the pad.',
      'Press forward smoothly until arms are nearly extended without locking out harshly.',
      'Return slowly under control until handles approach chest depth without slamming the stack.',
    ],
    commonMistake: 'Rolling shoulders forward off the pad at the end of the press.',
  },
  'ex-close-grip-bench': {
    steps: [
      'Lie flat and grip the bar roughly shoulder-width apart with wrists stacked straight.',
      'Lower the bar cleanly to your lower chest while keeping elbows tucked near your ribs.',
      'Press up powerfully until your triceps reach full lockout.',
    ],
    commonMistake: 'Placing hands too close together, which strains the wrists unnecessarily.',
  },
  'ex-decline-push-ups': {
    steps: [
      'Elevate your feet on a sturdy bench or box and place hands slightly wider than shoulders.',
      'Brace abs and glutes so your body forms a straight downward line.',
      'Lower your upper chest near the floor, then press back up with full control.',
    ],
    commonMistake: 'Allowing the lower back to arch deeply as you fatigue.',
  },
  'ex-incline-push-ups': {
    steps: [
      'Place hands firmly on a stable bench or box slightly wider than shoulder-width.',
      'Walk feet back into a tight plank with glutes squeezed and neck neutral.',
      'Lower your chest to the edge of the bench, then press straight back up.',
    ],
    commonMistake: 'Leading with your chin or hips instead of keeping the whole body rigid.',
  },
  'ex-db-chest-fly': {
    steps: [
      'Lie flat holding dumbbells above your chest with palms facing each other.',
      'Keep a soft bend in elbows and arc weights outward until you feel a chest stretch.',
      'Squeeze your chest to bring dumbbells back up along the same wide arc.',
    ],
    commonMistake: 'Going too heavy and letting shoulders drop below bench height painfully.',
  },
  'ex-archer-push-ups': {
    steps: [
      'Start in a wide push-up stance with fingertips angled slightly outward.',
      'Lower toward one hand while keeping the opposite arm straight out to the side.',
      'Press back to center and alternate sides under steady, controlled tempo.',
    ],
    commonMistake: 'Twisting the torso away from the working side during the descent.',
  },
  'ex-clap-push-ups': {
    steps: [
      'Take a strong push-up position with hands under shoulders and core braced tight.',
      'Lower smoothly to load power, then drive explosively upward off the ground.',
      'Clap quickly at peak height and land immediately with soft elbows to absorb force.',
    ],
    commonMistake: 'Attempting reps when fatigued, risking wrist or face impact on landing.',
  },

  // Back
  'ex-pull-ups': {
    steps: [
      'Hang from the bar with an overhand grip slightly wider than shoulders.',
      'Pull your shoulders down first, then drive elbows toward your ribs until chin clears the bar.',
      'Lower slowly to a full controlled dead hang between repetitions.',
    ],
    commonMistake: 'Kipping with the legs or stopping halfway down on each rep.',
  },
  'ex-chin-ups': {
    steps: [
      'Grab the bar with a shoulder-width underhand (supinated) grip from a full hang.',
      'Brace your core and pull your chest toward the bar by driving elbows downward.',
      'Lower smoothly back to straight arms before beginning the next rep.',
    ],
    commonMistake: 'Curling the wrists inward or swinging knees upward for momentum.',
  },
  'ex-inverted-row': {
    steps: [
      'Hang beneath a waist-high bar with heels on the floor and body rigid.',
      'Retract your shoulder blades and pull your lower chest straight up to the bar.',
      'Pause briefly at the top, then lower slowly back to full arm extension.',
    ],
    commonMistake: 'Letting hips sag toward the ground instead of maintaining a plank line.',
  },
  'ex-lat-pulldown': {
    steps: [
      'Lock thighs snugly under the pad and grip the wide bar outside shoulder width.',
      'Lean back slightly, keep chest tall, and pull the bar down to your upper chest.',
      'Extend arms slowly back overhead until your lats reach a full stretch.',
    ],
    commonMistake: 'Leaning way back and yanking the bar down with bodyweight momentum.',
  },
  'ex-barbell-row': {
    steps: [
      'Hinge at the hips to about 45° with a flat back and grip the bar outside knees.',
      'Pull the barbell toward your lower ribcage/belly button by driving elbows back.',
      'Lower with control without losing your braced hip-hinge posture.',
    ],
    commonMistake: 'Rounding the lower back or jerking upright on every repetition.',
  },
  'ex-db-row': {
    steps: [
      'Brace one knee and hand on a flat bench with a neutral spine and flat shoulders.',
      'Pull the dumbbell toward your hip in a gentle arc, keeping your elbow close.',
      'Lower smoothly to a full lat stretch without twisting your torso.',
    ],
    commonMistake: 'Shrugging the shoulder up to the ear or rotating your chest open to cheat.',
  },
  'ex-seated-cable-row': {
    steps: [
      'Sit tall on the bench with knees slightly bent and grip the handle with straight arms.',
      'Pull the handle to your lower ribs while squeezing your shoulder blades together.',
      'Extend arms smoothly forward, letting shoulders protract slightly before the next rep.',
    ],
    commonMistake: 'Swinging the torso excessively forward and backward like a seesaw.',
  },
  'ex-face-pull': {
    steps: [
      'Attach a rope at upper-chest or eye height and grasp it with thumbs pointing back.',
      'Step back into a staggered stance and pull the rope toward your forehead.',
      'Externally rotate hands outward so thumbs end behind your ears, then return slowly.',
    ],
    commonMistake: 'Using too much weight and shrugging your upper traps instead of rear delts.',
  },
  'ex-t-bar-row': {
    steps: [
      'Straddle the T-bar with feet shoulder-width apart and hinge firmly at the hips with a flat back.',
      'Grip the handle tightly and row the bar smoothly up toward your lower chest.',
      'Squeeze shoulder blades together briefly, then lower under control without rounding your spine.',
    ],
    commonMistake: 'Jerking your torso upright with lower-back momentum instead of driving elbows back.',
  },
  'ex-wide-grip-pull-ups': {
    steps: [
      'Take a wide overhand grip on the bar and engage your lats from a controlled hang.',
      'Pull elbows down and outward to raise your upper chest toward the bar.',
      'Lower smoothly all the way down without swinging between repetitions.',
    ],
    commonMistake: 'Going excessively wide and drastically cutting your range of motion.',
  },
  'ex-neutral-lat-pulldown': {
    steps: [
      'Attach a close or medium neutral-grip handle and sit securely under the leg pads.',
      'Pull elbows straight down along your sides toward your hips, keeping chest tall.',
      'Control the return overhead until your lats open completely.',
    ],
    commonMistake: 'Pulling with biceps only while rounding the upper shoulders forward.',
  },
  'ex-pendlay-row': {
    steps: [
      'Set the bar on the floor and hinge until your torso is nearly parallel with the ground.',
      'Explode the barbell up to your lower chest while keeping back angle completely still.',
      'Lower the bar cleanly back to a dead stop on the floor before the next rep.',
    ],
    commonMistake: 'Standing up slightly during the pull instead of staying parallel to the floor.',
  },
  'ex-straight-arm-pulldown': {
    steps: [
      'Set a straight bar or rope high and step back with arms nearly straight overhead.',
      'Hinge slightly forward and sweep the bar down in an arc toward your upper thighs.',
      'Pause briefly, squeezing your lats, then raise slowly back to a stretch.',
    ],
    commonMistake: 'Bending the elbows into a tricep pushdown instead of isolating the lats.',
  },
  'ex-muscle-ups': {
    steps: [
      'Hang from gymnastics rings with a strong false grip and initiate a high explosive pull.',
      'Draw the rings tightly to your lower chest while rotating shoulders cleanly forward over them.',
      'Transition smoothly into a ring dip and press to full straight-arm lockout above.',
    ],
    commonMistake: 'Transitioning one elbow at a time ("chicken-winging"), stressing the shoulders.',
  },
  'ex-explosive-pull-ups': {
    steps: [
      'Hang from the rings and generate a controlled hollow-to-arch kipping swing.',
      'Snap hips upward while driving straight arms down to pull your torso cleanly over the rings.',
      'Catch at the bottom of the dip and press smoothly to full lockout, lowering with control.',
    ],
    commonMistake: 'Transitioning one elbow at a time or flailing recklessly without shoulder control.',
  },
  'ex-weighted-pull-ups': {
    steps: [
      'Secure the weight belt or dumbbell snugly between ankles without letting it swing.',
      'Set shoulders down and pull smoothly until your chin clears the bar cleanly.',
      'Lower with steady control all the way to straight arms before repeating.',
    ],
    commonMistake: 'Adding load before mastering clean full-ROM bodyweight pull-ups.',
  },

  // Legs
  'ex-barbell-squat': {
    steps: [
      'Rack the bar across your upper traps, brace your belly, and step back to shoulder-width.',
      'Sit hips back and down while tracking knees smoothly over your toes.',
      'Drive evenly through mid-foot and heels to stand tall without knees caving in.',
    ],
    commonMistake: 'Collapsing knees inward or letting your chest pitch forward on the ascent.',
  },
  'ex-bodyweight-squat': {
    steps: [
      'Stand with feet roughly shoulder-width apart and toes turned slightly outward.',
      'Sit hips back and bend knees smoothly to parallel while keeping chest lifted.',
      'Drive through full feet to stand tall and sweep both arms straight overhead in one fluid reach.',
    ],
    commonMistake: 'Letting heels lift at the bottom or arching the lower back excessively during the overhead reach.',
  },
  'ex-bulgarian-split-squat': {
    steps: [
      'Place the top of your back foot on a bench and step the front foot forward firmly.',
      'Lower your back knee toward the floor while keeping slight forward torso lean.',
      'Drive through your front heel and mid-foot to rise smoothly back to start.',
    ],
    commonMistake: 'Standing too close to the bench so the front heel lifts and knee jams forward.',
  },
  'ex-glute-bridge': {
    steps: [
      'Lie on your back with knees bent, feet hip-width apart, and heels close to glutes.',
      'Drive through your heels to lift hips until shoulders, hips, and knees align.',
      'Squeeze glutes firmly for one second, then lower hips under control.',
    ],
    commonMistake: 'Overarching the lower back at the top instead of squeezing through the glutes.',
  },
  'ex-jump-squats': {
    steps: [
      'Drop into a quarter-to-half squat with chest proud and arms swinging backward.',
      'Explode upward by extending ankles, knees, and hips while swinging arms overhead.',
      'Land softly through balls of feet to heels, sinking right into the next squat.',
    ],
    commonMistake: 'Landing stiff-legged with loud impact or allowing knees to buckle inward.',
  },
  'ex-lunge-jumps': {
    steps: [
      'Start in a balanced split stance with both knees bent around 90°.',
      'Drive powerfully upward through both legs, switching feet cleanly mid-air.',
      'Land softly in the opposite lunge with torso upright and front knee aligned.',
    ],
    commonMistake: 'Crashing the back knee into the floor on landing.',
  },
  'ex-skater-hops': {
    steps: [
      'Shift onto one leg with knee softly bent and chest slightly hinged forward.',
      'Push laterally across to the opposite foot, swinging arms for athletic balance.',
      'Stick the landing softly for a beat before bounding cleanly back across.',
    ],
    commonMistake: 'Rushing side-to-side without stabilizing the landing knee over the foot.',
  },
  'ex-goblet-squat': {
    steps: [
      'Hold a dumbbell or kettlebell vertically against your chest with elbows tucked.',
      'Squat straight down between your knees while keeping your chest upright.',
      'Pause briefly at the bottom, then push through mid-foot to stand back up.',
    ],
    commonMistake: 'Letting the weight drift forward away from your chest during the descent.',
  },
  'ex-rdl': {
    steps: [
      'Stand tall holding the bar near thighs with shoulders packed and slight knee bend.',
      'Push hips straight backward, sliding the bar closely down your thighs and shins.',
      'Stop once you feel a deep hamstring stretch, then drive hips forward to stand.',
    ],
    commonMistake: 'Rounding the lower back or bending knees deeply like a conventional squat.',
  },
  'ex-db-rdl': {
    steps: [
      'Hold dumbbells in front of thighs with a braced core and soft bend in the knees.',
      'Hinge hips back smoothly, keeping dumbbells hugging closely to your legs.',
      'Drive hips forward and squeeze glutes to return cleanly to tall standing posture.',
    ],
    commonMistake: 'Letting the dumbbells drift far forward in front of your shins.',
  },
  'ex-leg-press': {
    steps: [
      'Place feet shoulder-width on the sled and keep lower back and glutes pressed to the seat.',
      'Release safeties and lower the sled until knees bend past 90° without hips curling.',
      'Press powerfully through heels and mid-foot without snapping knees fully locked.',
    ],
    commonMistake: 'Lowering so far that your tailbone peels off the back pad.',
  },
  'ex-walking-lunge': {
    steps: [
      'Hold dumbbells at your sides and step forward into a comfortable long stride.',
      'Lower until both knees reach roughly 90° while keeping torso tall and steady.',
      'Push forcefully through the front foot to step smoothly into the next lunge.',
    ],
    commonMistake: 'Walking on a tightrope stance instead of keeping feet hip-width apart.',
  },
  'ex-leg-curl': {
    steps: [
      'Adjust the pad so your knee joint lines up cleanly with the machine pivot point.',
      'Secure the thigh pad tightly and curl the lower pad smoothly beneath the seat.',
      'Return slowly under tension without letting the weight stack slam down.',
    ],
    commonMistake: 'Lifting hips off the seat or rushing the eccentric return phase.',
  },
  'ex-calf-raise': {
    steps: [
      'Stand with balls of feet on the edge of a step and heels free to drop below.',
      'Lower smoothly into a deep calf stretch for a full second.',
      'Drive straight up onto your big toes, pause hard at the top, and repeat.',
    ],
    commonMistake: 'Bouncing rapidly through partial reps without pausing at the bottom stretch.',
  },
  'ex-conventional-deadlift': {
    steps: [
      'Stand with mid-foot under the bar, hinge to grip outside shins, and flatten your back.',
      'Take slack out of the bar, brace hard, and push the floor away with your legs.',
      'Lock out tall with glutes squeezed, then hinge hips back to lower cleanly to the floor.',
    ],
    commonMistake: 'Jerking the bar off the floor with a rounded lower back.',
  },
  'ex-sumo-deadlift': {
    steps: [
      'Take a wide stance with toes angled out, grip inside knees, and keep chest lifted.',
      'Wedge hips close to the bar, push knees outward, and brace your torso rigidly.',
      'Drive straight upward through your feet until hips and knees lock out tall.',
    ],
    commonMistake: 'Letting knees collapse inward off the floor during the initial pull.',
  },
  'ex-front-squat': {
    steps: [
      'Rest the bar across your front delts with elbows driven high (clean or cross grip).',
      'Brace core tightly and squat straight down while keeping torso as vertical as possible.',
      'Drive elbows up as you push through mid-foot to stand back tall.',
    ],
    commonMistake: 'Dropping elbows downward, which causes the upper back to round and bar to roll.',
  },
  'ex-single-leg-rdl': {
    steps: [
      'Stand on one softly bent leg holding a dumbbell in the opposite or both hands.',
      'Hinge at the hips while extending the free leg straight behind you for balance.',
      'Keep hips square to the floor and squeeze the standing glute to return tall.',
    ],
    commonMistake: 'Opening the elevated hip outward toward the ceiling instead of staying level.',
  },
  'ex-step-ups': {
    steps: [
      'Place one full foot squarely on a knee-high box or bench holding dumbbells.',
      'Lean slightly forward and drive through the elevated heel to stand straight up.',
      'Lower back down slowly and quietly without pushing off hard with the back foot.',
    ],
    commonMistake: 'Launching upward off the floor leg instead of loading the working front leg.',
  },
  'ex-seated-calf-raise': {
    steps: [
      'Sit with knees tucked under the pad and balls of feet firmly on the platform edge.',
      'Release the safety catch and drop heels into a deep controlled stretch.',
      'Press smoothly up as high as possible onto your toes and pause briefly.',
    ],
    commonMistake: 'Using momentum to bounce the knees up and down rapidly.',
  },
  'ex-pistol-squats': {
    steps: [
      'Balance on one leg and extend the opposite leg straight out in front of you.',
      'Reach arms forward for counterbalance and lower smoothly into a deep single-leg squat.',
      'Drive firmly through the full standing foot to rise back up without twisting.',
    ],
    commonMistake: 'Letting the heel lift off the ground or collapsing the standing knee inward.',
  },
  'ex-depth-jumps': {
    steps: [
      'Start in an athletic squat with chest tall and hips hinged back.',
      'Explode powerfully upward extending ankles, knees, and hips to full height.',
      'Drop immediately back into a soft, controlled squat landing to absorb impact.',
    ],
    commonMistake: 'Landing stiff-legged with loud impact or letting knees cave inward.',
  },

  // Shoulders
  'ex-ohp': {
    steps: [
      'Grip the bar just outside shoulders, rest it on upper chest, and squeeze glutes tight.',
      'Tuck your chin slightly and press the bar straight overhead close to your face.',
      'Push your head gently through at the top with stacked wrists, then lower smoothly.',
    ],
    commonMistake: 'Overarching the lower back to press the weight up like an incline bench.',
  },
  'ex-db-shoulder-press': {
    steps: [
      'Sit on an upright bench with back supported and hold dumbbells at ear level.',
      'Press weights smoothly overhead until arms straighten without clanking bells.',
      'Lower slowly back down with elbows positioned slightly forward of your shoulders.',
    ],
    commonMistake: 'Flaring elbows completely flat out to the sides or arching off the pad.',
  },
  'ex-lateral-raise': {
    steps: [
      'Stand tall holding light dumbbells slightly in front of your hips with soft elbows.',
      'Raise arms out to the sides in a slight forward angle until parallel with the floor.',
      'Pause briefly at shoulder height, then lower slowly under full control.',
    ],
    commonMistake: 'Using heavy momentum and shrugging your upper traps upward.',
  },
  'ex-cable-lateral-raise': {
    steps: [
      'Set the pulley at wrist height, stand sideways, and grab the handle across your body.',
      'Sweep your arm smoothly out to the side until it reaches shoulder height.',
      'Control the return across your thighs keeping constant cable tension.',
    ],
    commonMistake: 'Twisting your torso sideways to swing the handle upward.',
  },
  'ex-rear-delt-fly': {
    steps: [
      'Hinge forward strongly at the hips with a flat back and dumbbells hanging below chest.',
      'Keep soft elbows and sweep weights out wide focusing on the backs of your shoulders.',
      'Squeeze rear delts briefly at the top, then lower slowly without swinging.',
    ],
    commonMistake: 'Pinching shoulder blades excessively and letting upper traps dominate.',
  },
  'ex-arnold-press': {
    steps: [
      'Sit tall holding dumbbells at chin height with palms facing directly toward you.',
      'As you press overhead, smoothly rotate palms outward until facing forward at the top.',
      'Reverse the rotation cleanly on the way back down to chin height.',
    ],
    commonMistake: 'Rotating too fast and rushing the movement with heavy bouncing weights.',
  },
  'ex-handstand-push-ups': {
    steps: [
      'Kick up cleanly against a wall with hands placed just outside shoulder width.',
      'Brace abs and glutes tightly, lowering your head smoothly in front of your hands.',
      'Drive through your palms back up to full straight-arm overhead lockout.',
    ],
    commonMistake: 'Allowing the lower back to sag heavily against the wall ("banana back").',
  },
  'ex-db-front-raise': {
    steps: [
      'Stand tall holding dumbbells across your thighs with arms nearly straight.',
      'Raise one or both bells smoothly in front of you up to shoulder height.',
      'Lower under steady control without swinging your torso backward.',
    ],
    commonMistake: 'Leaning backward to heave heavier dumbbells above eye level.',
  },
  'ex-upright-row': {
    steps: [
      'Hold the barbell slightly wider than shoulder-width against your thighs.',
      'Pull elbows smoothly outward and upward until upper arms approach parallel.',
      'Lower the bar down closely along your torso with full control.',
    ],
    commonMistake: 'Using a very narrow grip and pulling above shoulder height, pinching the shoulders.',
  },
  'ex-single-arm-shoulder-press': {
    steps: [
      'Hold one dumbbell at shoulder height while keeping feet planted and core braced rigid.',
      'Press vertically overhead without leaning sideways toward the opposite hip.',
      'Lower smoothly back to shoulder height with elbow tucked slightly forward.',
    ],
    commonMistake: 'Allowing your ribcage to tilt or twist sideways under the single-sided load.',
  },

  // Arms
  'ex-barbell-curl': {
    steps: [
      'Stand tall holding the barbell shoulder-width with elbows pinned near your ribs.',
      'Curl the bar smoothly upward toward your shoulders using strictly your biceps.',
      'Lower slowly back to full arm extension before initiating the next rep.',
    ],
    commonMistake: 'Swinging hips forward and leaning back to heave the bar up.',
  },
  'ex-hammer-curl': {
    steps: [
      'Hold dumbbells at your sides with palms facing inward (neutral grip).',
      'Keep elbows quiet by your torso and curl weights straight toward your shoulders.',
      'Lower smoothly to straight arms while maintaining neutral wrist alignment.',
    ],
    commonMistake: 'Drifting elbows forward and letting the front delts take over the lift.',
  },
  'ex-incline-db-curl': {
    steps: [
      'Set a bench to roughly 45° and let arms hang straight down behind your torso.',
      'Curl dumbbells smoothly upward while keeping elbows anchored pointing at the floor.',
      'Squeeze biceps at the top, then lower all the way into a gentle stretch.',
    ],
    commonMistake: 'Sliding elbows forward off the vertical line during the upward curl.',
  },
  'ex-tricep-bench-dips': {
    steps: [
      'Grip the edge of a sturdy bench behind you with legs extended or knees bent.',
      'Keep your back close to the bench and bend elbows straight back to roughly 90°.',
      'Press through your palms to lock out arms cleanly at the top.',
    ],
    commonMistake: 'Drifting hips far forward away from the bench and straining the shoulders.',
  },
  'ex-tricep-pushdown': {
    steps: [
      'Attach a rope or bar high, stand tall, and pin elbows securely against your sides.',
      'Push the handle downward until arms straighten fully, flaring the rope at the bottom.',
      'Let forearms rise slowly back past 90° without moving your upper arms.',
    ],
    commonMistake: 'Leaning over the stack and pushing down with bodyweight and shoulder motion.',
  },
  'ex-overhead-tricep-ext': {
    steps: [
      'Attach a rope low or mid height, face away, and step into a staggered stance.',
      'Hold the rope overhead with elbows bent back and pointing forward.',
      'Extend arms straight ahead smoothly, then lower slowly into a full tricep stretch.',
    ],
    commonMistake: 'Flaring elbows far outward and arching your lower back excessively.',
  },
  'ex-skull-crushers': {
    steps: [
      'Lie flat holding dumbbells above your shoulders with palms facing each other.',
      'Bend only at the elbows to lower the weights smoothly beside your temples.',
      'Extend arms cleanly back up to the starting position squeezing triceps.',
    ],
    commonMistake: 'Letting upper arms rock back and forth aggressively during heavy reps.',
  },
  'ex-preacher-curl': {
    steps: [
      'Seat yourself snugly so armpits rest comfortably over the top edge of the angled pad.',
      'Grip the bar and lower under control until arms are nearly extended without snapping.',
      'Curl smoothly back up squeezing biceps hard without lifting elbows off the pad.',
    ],
    commonMistake: 'Dropping quickly into hyperextended elbows at the bottom stretch.',
  },
  'ex-concentration-curl': {
    steps: [
      'Sit on a bench edge, brace the back of your working upper arm against your inner thigh.',
      'Curl the dumbbell smoothly toward your shoulder with palm facing upward.',
      'Pause briefly at peak contraction, then lower steadily to full extension.',
    ],
    commonMistake: 'Pulling the torso upright or lifting the shoulder to swing the dumbbell.',
  },
  'ex-reverse-tricep-pushdown': {
    steps: [
      'Grab the straight bar with an underhand (palms-up) shoulder-width grip.',
      'Keep elbows locked near your ribs and press downward to full lockout.',
      'Return smoothly back up to forearm-parallel without letting wrists fold back.',
    ],
    commonMistake: 'Using too much weight and bending wrists backward under load.',
  },
  'ex-weighted-dips': {
    steps: [
      'Attach weight securely, step onto parallel bars, and lock arms upright with neutral spine.',
      'Keep torso relatively upright and lower elbows straight back to about 90°.',
      'Drive powerfully upward to full lockout without shrugging shoulders at the top.',
    ],
    commonMistake: 'Dropping carelessly into the bottom position without controlled deceleration.',
  },

  // Core
  'ex-plank': {
    steps: [
      'Support yourself on forearms and toes with elbows stacked directly beneath shoulders.',
      'Squeeze glutes, quads, and abs while gently tucking your pelvis under.',
      'Hold steady breathing evenly without letting hips sag or pike upward.',
    ],
    commonMistake: 'Holding your breath or letting your lower back arch toward the floor.',
  },
  'ex-hanging-leg-raise': {
    steps: [
      'Hang straight from a pull-up bar with shoulders lightly engaged and legs together.',
      'Curl your pelvis upward to bring knees or straight legs cleanly past hip height.',
      'Lower slowly to full hang without swinging backward on momentum.',
    ],
    commonMistake: 'Simply lifting knees with hip flexors without curling the pelvis upward.',
  },
  'ex-cable-crunch': {
    steps: [
      'Kneel below a high rope pulley and hold the rope snugly beside your temples.',
      'Fix hips in place and curl your ribcage down smoothly toward your pelvis.',
      'Pause squeezing abs hard, then uncurl smoothly with control back to start.',
    ],
    commonMistake: 'Sitting hips back toward your heels and pulling down with bodyweight.',
  },
  'ex-dead-bug': {
    steps: [
      'Lie on your back with arms straight up and knees bent at 90° directly over hips.',
      'Press your lower back firmly into the floor and slowly extend opposite arm and leg.',
      'Exhale and return smoothly to start before alternating cleanly to the other side.',
    ],
    commonMistake: 'Rushing repetitions and letting the lower back pop off the floor.',
  },
  'ex-russian-twist': {
    steps: [
      'Sit leaning back around 45° with chest proud and feet lightly lifted or grounded.',
      'Hold a kettlebell or weight close to your ribs and rotate shoulders smoothly side to side.',
      'Tap lightly near each hip while keeping lower body calm and steady.',
    ],
    commonMistake: 'Swinging only the arms back and forth without rotating the ribcage.',
  },
  'ex-side-plank': {
    steps: [
      'Lie on one side and stack elbow directly beneath shoulder with feet stacked or staggered.',
      'Lift hips cleanly so your body forms a rigid straight line from head to ankles.',
      'Hold firmly squeezing obliques and glutes without letting hips drift back.',
    ],
    commonMistake: 'Rolling top shoulder or hip forward toward the floor during the hold.',
  },
  'ex-bicycle-crunches': {
    steps: [
      'Lie flat with fingertips lightly behind ears and lower back anchored to the mat.',
      'Lift shoulder blades and rotate opposite shoulder toward bent knee as the other leg extends.',
      'Alternate smoothly with deliberate pause rather than frantic pedaling.',
    ],
    commonMistake: 'Pulling sharply on the back of your neck with interlocked hands.',
  },
  'ex-l-sit-hold': {
    steps: [
      'Sit upright on the floor with legs straight ahead and plant palms firmly beside your thighs.',
      'Depress shoulders forcefully downward to lift hips and straight legs together off the floor.',
      'Hold the crisp L shape with quads and abs braced while breathing steadily.',
    ],
    commonMistake: 'Shrugging shoulders up toward the ears and letting the knees bend downward.',
  },
  'ex-toes-to-bar': {
    steps: [
      'Begin in an active dead hang with tight core and slight lat engagement.',
      'Keep legs locked straight as you lift them smoothly up to horizontal (90°).',
      'Pause briefly at the top, then lower slowly all the way down without swinging.',
    ],
    commonMistake: 'Swinging backward on momentum or bending knees to heave legs up.',
  },
  'ex-ab-wheel-rollout': {
    steps: [
      'Kneel on a mat holding the wheel directly beneath shoulders with tailbone tucked.',
      'Roll forward slowly while maintaining a rigid rounded hollow spine and braced abs.',
      'Stop before hips sag, then pull your hips and arms smoothly back to start.',
    ],
    commonMistake: 'Rolling out so far that your lower back arches sharply and takes the load.',
  },

  // Cardio & Conditioning
  'ex-kb-swing': {
    steps: [
      'Stand just wider than shoulders, hinge hips back, and hike the kettlebell between thighs.',
      'Snap hips powerfully forward to tall plank posture, letting arms float to chest height.',
      'Let gravity bring the bell back before hinging sharply into the next crisp swing.',
    ],
    commonMistake: 'Squatting up and down or muscling the bell up using your front shoulders.',
  },
  'ex-kb-snatch': {
    steps: [
      'Hike one kettlebell tightly back between your legs with a flat spine and braced core.',
      'Drive hips explosively forward while pulling the elbow up and punching through overhead.',
      'Absorb the lockout smoothly straight overhead, then guide the bell back down into the hinge.',
    ],
    commonMistake: 'Letting the kettlebell flip over the top and slap hard against your forearm.',
  },
  'ex-burpees': {
    steps: [
      'Drop hands cleanly to the floor in front of feet and kick back into a firm plank.',
      'Lower chest gently to the ground (or hold strong plank) and press back up.',
      'Snap feet forward outside hands and jump smoothly overhead with soft landing.',
    ],
    commonMistake: 'Sagging the lower back into the plank when moving rapidly under fatigue.',
  },
  'ex-high-knees': {
    steps: [
      'Place both palms flat against a sturdy wall at chest height and walk feet back into a forward sprint lean.',
      'Keep your body straight from head to heel with abs braced tight.',
      'Drive alternating knees rapidly toward your chest while staying light on the balls of your feet.',
    ],
    commonMistake: 'Letting hips sag downward or pushing away from the wall with rounded shoulders.',
  },
  'ex-jumping-jacks': {
    steps: [
      'Stand upright, drop smoothly into a shallow squat, and load hips and arms.',
      'Jump explosively upward while sweeping straight legs out wide into a mid-air straddle.',
      'Reach hands cleanly toward toes at the peak, then land softly into your squat.',
    ],
    commonMistake: 'Landing flat-footed with locked knees after coming down from the jump.',
  },
  'ex-mountain-climbers': {
    steps: [
      'Hold a strong high plank with shoulders stacked directly over wrists and core braced.',
      'Drive one knee briskly toward your chest while keeping the opposite leg straight.',
      'Switch legs rapidly in rhythm while keeping hips level and low.',
    ],
    commonMistake: 'Piking hips high into the air or drifting shoulders backward behind hands.',
  },
  'ex-incline-walk': {
    steps: [
      'Set treadmill incline between 6–12% and choose a brisk sustainable walking pace.',
      'Stand upright with slight natural forward lean from ankles and swing arms freely.',
      'Keep steady rhythmic breathing throughout without holding onto the handrails.',
    ],
    commonMistake: 'Gripping the front rails and leaning back, which cuts incline workload sharply.',
  },

  // Gap-fill Exercises (28)
  // Chest
  'ex-incline-barbell-bench': {
    steps: [
      'Set an incline bench to 30°, pinch shoulder blades back, and grip just wider than shoulders.',
      'Unrack and lower the barbell smoothly under control to your upper chest/clavicle.',
      'Press powerfully upward until arms reach full lockout without losing upper-back tightness.',
    ],
    commonMistake: 'Lowering the bar too low toward the stomach or bouncing off the chest.',
  },
  'ex-pec-deck': {
    steps: [
      'Adjust the seat so handles align with mid-chest and keep shoulder blades flat on the pad.',
      'Sweep arms smoothly together with a slight soft elbow bend until handles nearly touch.',
      'Hold a one-second squeeze in the center, then open slowly to a controlled chest stretch.',
    ],
    commonMistake: 'Letting the shoulders roll forward off the pad at the end of each rep.',
  },
  'ex-db-pullover': {
    steps: [
      'Lie flat or across a bench holding one dumbbell vertically above your chest with both hands.',
      'Keep a gentle bend in your elbows and arc the weight backward behind your head.',
      'Stop at a comfortable stretch, then pull the dumbbell back over your chest squeezing lats and pecs.',
    ],
    commonMistake: 'Overarching the lower back aggressively as the arms travel overhead.',
  },

  // Back & Traps
  'ex-db-shrugs': {
    steps: [
      'Stand tall holding heavy dumbbells at your sides with arms straight and chest lifted.',
      'Elevate your shoulders straight up toward your ears without rolling them forward.',
      'Pause briefly at the peak contraction, then lower smoothly into a gentle stretch.',
    ],
    commonMistake: 'Rolling shoulders in big circles instead of pulling straight up and down.',
  },
  'ex-barbell-shrugs': {
    steps: [
      'Grip the barbell just outside thighs, stand tall with braced core and neutral neck.',
      'Shrug your shoulders straight upward powerfully while keeping elbows fully straight.',
      'Hold one beat at the top, then lower slowly under full control.',
    ],
    commonMistake: 'Jerking knees or bending elbows to heave excessive weight upward.',
  },
  'ex-back-extension': {
    steps: [
      'Set the hip pad just below your hip creases and lock ankles securely behind the rollers.',
      'Cross arms over chest, hinge smoothly downward keeping your spine neutral.',
      'Squeeze glutes and lower back to rise cleanly until your body forms a straight line.',
    ],
    commonMistake: 'Hyperextending past straight line into an aggressive lower-back arch at the top.',
  },

  // Legs & Glutes
  'ex-barbell-hip-thrust': {
    steps: [
      'Rest your upper back across a sturdy bench with a padded barbell placed over your hip crease.',
      'Plant feet hip-width apart so shins stand vertical at the top of the lift.',
      'Drive through heels to lift hips to full lockout, tuck chin slightly, and squeeze glutes hard.',
    ],
    commonMistake: 'Overarching the lower back instead of finishing the rep with a posterior pelvic tilt.',
  },
  'ex-leg-extension': {
    steps: [
      'Align your knees cleanly with the machine pivot and rest the shin pad above your ankles.',
      'Grip the side handles tightly to keep hips anchored firmly to the seat.',
      'Extend legs smoothly to straight lockout, pause briefly, and lower slowly under control.',
    ],
    commonMistake: 'Kicking explosively upward and letting the weight stack crash down.',
  },
  'ex-lying-leg-curl': {
    steps: [
      'Lie face down with knees just off the bench edge and pad resting behind lower calves.',
      'Press hips gently into the bench and curl your heels smoothly toward your glutes.',
      'Pause briefly at peak squeeze, then lower slowly all the way down with tension.',
    ],
    commonMistake: 'Lifting your hips off the pad to yank the weight up with the lower back.',
  },
  'ex-hack-squat': {
    steps: [
      'Rest shoulders snugly under the pads, press your entire back flush, and place feet mid-platform.',
      'Unlock safeties and bend knees deeply under control until thighs pass parallel.',
      'Drive evenly through mid-foot and heels to return tall without locking knees violently.',
    ],
    commonMistake: 'Letting your lower back curl off the pad or heels lift at the bottom.',
  },
  'ex-wall-sit': {
    steps: [
      'Slide your back flat against a sturdy wall with hips and knees at roughly 90°.',
      'Press your lower back gently into the wall and keep hands off your thighs.',
      'Alternate lifting one foot a few inches off the floor under control without letting hips drop or twist.',
    ],
    commonMistake: 'Resting hands on your thighs or leaning to one side when lifting a foot.',
  },

  // Shoulders
  'ex-reverse-pec-deck': {
    steps: [
      'Sit facing the machine pad with chest braced and seat adjusted so arms sit parallel to the floor.',
      'Sweep arms backward in a wide arc keeping elbows softly bent and shoulders down.',
      'Squeeze rear delts briefly at the back, then return smoothly without slamming the stack.',
    ],
    commonMistake: 'Shrugging traps upward or leaning backward to heave heavy handles.',
  },
  'ex-cable-front-raise': {
    steps: [
      'Attach a rope or straight handle at the lowest pulley setting and face away from the stack.',
      'Stand tall with braced core and raise your straight arm smoothly to shoulder height.',
      'Lower slowly under control keeping constant cable tension at the bottom.',
    ],
    commonMistake: 'Leaning backward and swinging the hips to toss the handle upward.',
  },

  // Arms & Forearms
  'ex-cable-bicep-curl': {
    steps: [
      'Attach a straight or EZ bar at the lowest pulley and stand tall gripping shoulder-width.',
      'Pin elbows firmly at your sides and curl the bar smoothly upward to shoulder level.',
      'Pause briefly squeezing biceps, then extend slowly maintaining steady cable tension.',
    ],
    commonMistake: 'Rocking the torso back or letting elbows drift far forward.',
  },
  'ex-reverse-barbell-curl': {
    steps: [
      'Grip a barbell with an overhand (pronated) shoulder-width grip and arms straight.',
      'Keep elbows tucked beside ribs and curl smoothly upward targeting forearms and brachialis.',
      'Lower under steady control without letting wrists break downward.',
    ],
    commonMistake: 'Using too much weight and swinging hips forward to initiate the curl.',
  },
  'ex-db-wrist-curl': {
    steps: [
      'Sit on a bench resting your forearms flat on thighs with palms facing up over knees.',
      'Let the dumbbells roll gently toward your fingertips into a forearm stretch.',
      'Curl wrists smoothly upward squeezing forearms, then lower slowly back down.',
    ],
    commonMistake: 'Lifting your forearms off your thighs during the upward wrist curl.',
  },
  'ex-db-tricep-kickback': {
    steps: [
      'Hinge forward with a flat back and bring your upper arms tightly alongside your torso.',
      'Keep upper arms completely still and extend forearms backward until straight.',
      'Squeeze triceps for a full second at lockout, then bend elbows back to 90°.',
    ],
    commonMistake: 'Dropping the elbow downward and swinging the dumbbell like a pendulum.',
  },
  'ex-farmers-walk': {
    steps: [
      'Pick up a pair of heavy dumbbells safely with a flat back and stand tall.',
      'Pull shoulders back and down, brace your core tight, and keep eyes straight ahead.',
      'Walk briskly with short controlled steps while keeping the weights from swinging.',
    ],
    commonMistake: 'Slouching shoulders forward or leaning sideways as grip fatigues.',
  },

  // Core
  'ex-cable-woodchopper': {
    steps: [
      'Set the pulley high (or low), stand sideways, and grasp the handle with both hands.',
      'Pivot your back foot softly as you pull the handle diagonally across your body.',
      'Control the return back to the start position while resisting sudden twisting.',
    ],
    commonMistake: 'Yanking with only your arms instead of rotating through the torso and hips.',
  },
  'ex-pallof-press': {
    steps: [
      'Anchor a resistance band at chest height, step sideways to build tension, and hold at sternum.',
      'Brace abs and glutes firmly, then press hands straight forward in front of your chest.',
      'Hold 1–2 seconds resisting rotational pull, then draw hands smoothly back to chest.',
    ],
    commonMistake: 'Letting the band twist your shoulders or hips toward the anchor.',
  },
  'ex-v-ups': {
    steps: [
      'Lie flat on your back with straight legs together and arms extended overhead.',
      'Simultaneously lift torso and straight legs to meet in a crisp V shape at the top.',
      'Lower smoothly under control back to the mat without crashing heels down.',
    ],
    commonMistake: 'Bending knees heavily or swinging arms aggressively to skip ab tension.',
  },
  'ex-flutter-kicks': {
    steps: [
      'Lie face down across a bench so your hips sit securely on the edge and legs extend straight.',
      'Brace your torso and hold the bench edges firmly to keep your pelvis steady.',
      'Alternate crisp, controlled upward kicks squeezing glutes and hamstrings on every rep.',
    ],
    commonMistake: 'Hyperextending your lower back aggressively instead of driving from the glutes.',
  },

  // Cardio & Circuits
  'ex-jump-rope': {
    steps: [
      'Hold handles lightly near hip level with elbows close to your ribs and shoulders relaxed.',
      'Turn the rope smoothly using crisp wrist circles rather than wide arm swings.',
      'Hop just high enough on the balls of your feet to clear the rope cleanly each turn.',
    ],
    commonMistake: 'Jumping way too high or landing heavily flat-footed.',
  },
  'ex-battle-ropes': {
    steps: [
      'Drop into a strong athletic quarter-squat with chest tall and a loose grip on both ends.',
      'Drive arms rapidly up and down in alternating waves reaching all the way to the anchor.',
      'Keep hips quiet and breathe rhythmically throughout the entire work interval.',
    ],
    commonMistake: 'Standing straight upright or letting lower back bounce with every wave.',
  },
  'ex-kb-thruster': {
    steps: [
      'Clean kettlebell(s) to the rack position with elbows tucked and feet shoulder-width apart.',
      'Squat smoothly downward until thighs reach parallel while keeping chest tall.',
      'Drive powerfully upward and use leg momentum to press cleanly straight overhead.',
    ],
    commonMistake: 'Pausing at the top of the squat and turning it into two disconnected moves.',
  },
  'ex-bear-crawl': {
    steps: [
      'Start on hands and toes with shoulders over wrists and knees hovering 1 inch off the floor.',
      'Step forward smoothly moving opposite hand and foot together in short controlled strides.',
      'Keep your back completely flat and hips level as if balancing a cup on your spine.',
    ],
    commonMistake: 'Letting hips shoot high in the air or letting knees drift wide outward.',
  },

  // Resistance Bands
  'ex-band-pull-aparts': {
    steps: [
      'Hold a light band at chest height with arms straight and palms facing down or up.',
      'Squeeze shoulder blades together to pull the band straight across your chest.',
      'Pause briefly at full stretch, then return slowly while keeping mild tension.',
    ],
    commonMistake: 'Shrugging shoulders up toward your ears or arching the lower back.',
  },
  'ex-band-seated-row': {
    steps: [
      'Sit tall on the floor with legs extended and the band looped securely around mid-feet.',
      'Pull elbows straight back past your ribs while drawing shoulder blades down and together.',
      'Return smoothly forward without rounding your upper back or shrugging.',
    ],
    commonMistake: 'Rocking backward with momentum instead of rowing cleanly with the back.',
  },
  'ex-band-chest-press': {
    steps: [
      'Loop the band around a solid anchor (or upper back) and step forward into a staggered stance.',
      'Keep ribs down and elbows at roughly 45°, holding handles right beside your chest.',
      'Press both hands forward until arms extend, then control the band back to chest height.',
    ],
    commonMistake: 'Letting the band yank your elbows behind your torso or flaring wrists backward.',
  },
  'ex-band-face-pull': {
    steps: [
      'Anchor the band near face height and grip both sides with thumbs pointing back.',
      'Pull the band toward your forehead, keeping elbows lifted at shoulder level.',
      'Rotate forearms back at the peak squeeze, pause 1 second, and return under control.',
    ],
    commonMistake: 'Pulling too low toward the chest and missing the rear-delt external rotation.',
  },
  'ex-band-squat': {
    steps: [
      'Stand hip-width on the center of a long loop band and bring the top loop up onto your shoulders.',
      'Brace your core, push hips back, and squat down keeping knees aligned over toes.',
      'Drive upward evenly as band tension increases toward lockout.',
    ],
    commonMistake: 'Letting knees collapse inward or letting the band pull your chest forward.',
  },
  'ex-band-monster-walk': {
    steps: [
      'Stand tall with feet together, brace your core, and keep chest lifted.',
      'Step wide to one side, sinking hips back into a deep single-leg squat with trailing leg straight.',
      'Push firmly through your bent heel to return smoothly to standing and switch sides.',
    ],
    commonMistake: 'Letting the working knee collapse inward or shifting weight onto your toes.',
  },
  'ex-band-glute-kickback': {
    steps: [
      'Anchor a mini band around both ankles or loop a long band around one foot.',
      'Hold a wall or bench for balance, keep torso tall, and brace your abs.',
      'Kick one heel straight back squeezing the glute at top, then return smoothly.',
    ],
    commonMistake: 'Overarching the lower back to fake extra leg height behind you.',
  },
  'ex-band-bicep-curl': {
    steps: [
      'Stand solidly on the band with feet hip-width and grip the ends with palms forward.',
      'Pin elbows snug against your ribs and curl upward smoothly against rising tension.',
      'Squeeze biceps at the top and lower steadily without letting the band snap back.',
    ],
    commonMistake: 'Drifting elbows forward or leaning back to finish the top of the curl.',
  },
  'ex-band-tricep-pressdown': {
    steps: [
      'Anchor a band at shoulder height and stand sideways holding the handle with bent elbow.',
      'Keep your upper arm raised horizontally and completely still at shoulder level.',
      'Extend your forearm smoothly outward to straight-arm lockout, then return under control.',
    ],
    commonMistake: 'Dropping your elbow down or leaning your torso to help push the band.',
  },
  'ex-band-assisted-pull-ups': {
    steps: [
      'Hitch a long loop band over the pull-up bar and securely place one foot or knee inside.',
      'Hang tall with arms fully extended and engage lats by pulling shoulders down.',
      'Pull chest smoothly toward the bar, pause briefly, and descend all the way down.',
    ],
    commonMistake: 'Bouncing rapidly off the bottom of the band instead of controlling each rep.',
  },

  // Towels & Sliders
  'ex-towel-doorway-row': {
    steps: [
      'Secure a thick towel around a sturdy post, heavy door anchor, or secure knob.',
      'Walk feet forward, lean back into a straight plank, and grip towel ends firmly.',
      'Pull chest smoothly toward your hands squeezing upper back, then lower under control.',
    ],
    commonMistake: 'Using an unanchored or fragile door handle — always test anchor strength first.',
  },
  'ex-archer-pull-ups': {
    steps: [
      'Hang from the pull-up bar with a wide overhand grip and engage your lats.',
      'Pull your chest smoothly toward one hand while letting the opposite arm straighten out.',
      'Lower cleanly to the center dead hang and repeat evenly on the opposite side.',
    ],
    commonMistake: 'Swinging hips sideways or cutting the bottom range short between sides.',
  },
  'ex-nordic-hamstring-curl': {
    steps: [
      'Kneel on a padded mat with ankles hooked firmly under a heavy anchor or partner.',
      'Squeeze glutes and keep a straight line from knees to head as you lean slowly forward.',
      'Catch yourself gently with hands near the floor and give a light push to return upward.',
    ],
    commonMistake: 'Bending sharply at the hips instead of hinging smoothly from the knees.',
  },
  'ex-sliding-pike-bodysaw': {
    steps: [
      'Set up in a forearm plank with shins or ankles resting atop a foam roller.',
      'Brace abs hard and keep ribs tucked down to protect your lower spine.',
      'Saw smoothly backward and forward over your elbows by rolling along the foam roller.',
    ],
    commonMistake: 'Letting your lower back sag as your body glides backward.',
  },
  'ex-bodyweight-leg-curl-bicep': {
    steps: [
      'Sit or lean comfortably and interlock your hand underneath one bent thigh or knee.',
      'Apply steady gentle downward pressure with your leg while keeping elbow braced.',
      'Curl smoothly upward against your leg resistance, squeeze 1 second, and lower slowly.',
    ],
    commonMistake: 'Using zero leg resistance or rushing reps without steady peak tension.',
  },

  // Hand Grippers, Forearms & Weighted Gear
  'ex-hand-gripper-crush': {
    steps: [
      'Sit firmly at the wrist curl machine and rest both forearms flat on the support pad.',
      'Grip the handles palms-up and lower smoothly to open your wrists into a controlled stretch.',
      'Curl wrists forcefully upward squeezing your forearms hard at peak flexion.',
    ],
    commonMistake: 'Lifting forearms completely off the pad or bouncing rapidly at the bottom.',
  },
  'ex-l-sit-pull-ups': {
    steps: [
      'Hang from the bar with shoulders engaged and lift both straight legs parallel to the floor.',
      'Hold the tight L-sit core brace as you drive elbows down to bring chest to the bar.',
      'Lower smoothly to straight arms while keeping legs lifted throughout the set.',
    ],
    commonMistake: 'Letting knees bend or dropping your legs below horizontal as you pull up.',
  },
  'ex-barbell-reverse-wrist-curl': {
    steps: [
      'Kneel or sit beside a bench with forearms resting flat and wrists hanging off the edge, palms down.',
      'Grip a light barbell or EZ bar and lower your knuckles gently down toward the floor.',
      'Extend wrists smoothly upward, pause briefly at the top, and lower with control.',
    ],
    commonMistake: 'Using heavy weight and lifting forearms completely off the bench.',
  },
  'ex-wrist-roller': {
    steps: [
      'Hold the roller straight out in front of you at shoulder or chest height with elbows soft.',
      'Alternate crisp forward/backward wrist rotations to wind the rope all the way up.',
      'Slowly unwind the weight back down using controlled reverse wrist turns.',
    ],
    commonMistake: 'Letting the weight plummet uncontrolled on the way down instead of resisting it.',
  },
  'ex-weighted-vest-push-ups': {
    steps: [
      'Position two low sturdy benches just wider than shoulder width and start with hands on the benches.',
      'Drop smoothly off the benches onto the floor into a controlled bottom push-up stretch.',
      'Explode powerfully off the floor to land your hands cleanly back atop both benches.',
    ],
    commonMistake: 'Crashing onto locked elbows or letting your lower back sag on landing.',
  },
  'ex-weighted-vest-squats': {
    steps: [
      'Strap a loaded dip belt snugly around your hips and stand across two sturdy benches.',
      'Keep chest proud and arms straight out front for counterbalance as the weight hangs between legs.',
      'Squat smoothly down to parallel, then drive through mid-foot back to standing.',
    ],
    commonMistake: 'Letting the hanging weight swing erratically or rounding your chest forward.',
  },
  'ex-ankle-weight-leg-raises': {
    steps: [
      'Lie flat along a bench and grip the edges securely behind your head for stability.',
      'Flatten your lower back firmly against the bench and brace your abs.',
      'Raise straight legs up to 90° and lower slowly stopping smoothly at bench level.',
    ],
    commonMistake: 'Arching your lower back sharply off the bench as legs lower down.',
  },
  'ex-weighted-donkey-calf-raise': {
    steps: [
      'Place toes on a raised edge, brace hands on a sturdy support, and hinge forward at the hips.',
      'Lower heels deeply below the step edge to stretch calves with straight knees.',
      'Drive upward onto the balls of your feet, pause 1 second squeezing hard, and lower slowly.',
    ],
    commonMistake: 'Bouncing rapidly through the bottom instead of pausing in the full stretch.',
  },
  'ex-wrist-weight-shadow-boxing': {
    steps: [
      'Adopt a light athletic boxing stance with knees soft and weight evenly balanced.',
      'Keep hands near cheekbones, chin tucked, and elbows close to your ribs.',
      'Snap crisp, controlled jabs, crosses, and hooks while staying light on your feet.',
    ],
    commonMistake: 'Dropping your guard hand low or snapping elbows violently into hyperextension.',
  },

  // Rings & Suspension Straps
  'ex-ring-rows': {
    steps: [
      'Set rings around waist height, grip firmly, and walk feet forward into a rigid angled plank.',
      'Pull shoulder blades back and drive elbows past ribs until rings touch your lower chest.',
      'Pause briefly at top and lower under control keeping hips straight.',
    ],
    commonMistake: 'Dropping hips down first or jutting your chin forward to reach the rings.',
  },
  'ex-ring-dips': {
    steps: [
      'Press up to a strong support hold with locked elbows and rings pressed snug to your hips.',
      'Lower smoothly forward-leaning until shoulders sit just below elbow height.',
      'Drive upward strongly and rotate rings slightly outward at the top lockout.',
    ],
    commonMistake: 'Letting rings drift far away from your sides before building support stability.',
  },
  'ex-ring-push-ups': {
    steps: [
      'Set rings just above floor height and walk feet back into a tight hollow plank.',
      'Lower your chest smoothly past the rings keeping forearms vertical and elbows tucked 45°.',
      'Press back up cleanly keeping straps still and core locked tight.',
    ],
    commonMistake: 'Shrugging shoulders or flaring straps wildly outward during the descent.',
  },
  'ex-ring-ab-fallout': {
    steps: [
      'Stand facing away from low-set rings and lean straight into a braced angled plank.',
      'Extend both arms slowly overhead keeping glutes squeezed and ribs tucked down.',
      'Use your abs and lats to pull arms smoothly back underneath your chest.',
    ],
    commonMistake: 'Letting your lower back collapse into an arch at full extension.',
  },
  'ex-suspended-reverse-crunch': {
    steps: [
      'Place both feet securely in low suspension straps and establish a rigid high push-up plank.',
      'Keep your spine neutral as you draw both knees smoothly forward toward your chest.',
      'Press feet steadily back out into a full plank without letting hips drop.',
    ],
    commonMistake: 'Swinging straps back and forth with momentum instead of bracing your abs.',
  },

  // Parallettes & Wall
  'ex-hindu-push-ups': {
    steps: [
      'Begin in a downward-dog pike with hips high, legs straight, and hands shoulder-width.',
      'Bend elbows to dive head and chest smoothly low along the floor, then press into upward dog.',
      'Reverse the motion or lift hips cleanly straight back up into the starting pike.',
    ],
    commonMistake: 'Dragging your hips on the floor or letting shoulders shrug up by your ears.',
  },
  'ex-parallette-tuck-planche': {
    steps: [
      'Squat low with palms planted firmly on the floor shoulder-width apart and fingers spread for balance.',
      'Rest knees gently against the backs or outsides of your upper arms and tuck elbows close.',
      'Lean shoulders smoothly forward until feet float off the floor and hold steadily with braced abs.',
    ],
    commonMistake: 'Hopping aggressively into position instead of slowly transferring weight onto your hands.',
  },
  'ex-wall-handstand-hold': {
    steps: [
      'Plant hands shoulder-width apart on the floor and kick one leg smoothly upward into a handstand.',
      'Press tall through shoulders, stack hips neatly over wrists, and squeeze glutes and abs.',
      'Grip the floor lightly with fingertips to balance and breathe calmly throughout the hold.',
    ],
    commonMistake: 'Allowing the lower back to sag into a deep banana arch overhead.',
  },
  'ex-roller-shoulder-retractor': {
    steps: [
      'Sit tall on a foam roller or bench with neutral spine and arms relaxed beside your torso.',
      'Gently glide shoulder blades downward and squeeze them together behind your ribs.',
      'Hold 2 seconds with neck relaxed and ribs tucked down, then slowly release.',
    ],
    commonMistake: 'Shrugging shoulders up toward your ears instead of depressing them down and back.',
  },

  // Medicine & Swiss Ball
  'ex-med-ball-slams': {
    steps: [
      'Hold a non-bounce medicine ball at chest level with feet shoulder-width apart.',
      'Reach tall overhead onto the balls of your feet, bracing your abs.',
      'Drive hips back and slam the ball explosively straight between your feet, catching it low.',
    ],
    commonMistake: 'Using only your arms instead of snapping hips downward with full-body power.',
  },
  'ex-med-ball-chest-pass': {
    steps: [
      'Stand facing a sturdy wall or partner with knees soft and medicine ball at chest level.',
      'Brace your core and step slightly forward as you drive both hands straight ahead.',
      'Release the ball powerfully, absorb the catch smoothly back into your chest, and reset.',
    ],
    commonMistake: 'Flaring elbows awkwardly high or pushing only from wrists instead of chest drive.',
  },
  'ex-swiss-ball-hamstring-curl': {
    steps: [
      'Lie on your back with calves and heels resting comfortably on top of a Swiss ball.',
      'Bridge hips cleanly upward so torso and thighs form one straight line.',
      'Curl heels toward your glutes rolling the ball in, then extend back smoothly.',
    ],
    commonMistake: 'Dropping hips down toward the floor as soon as you curl the ball inward.',
  },
  'ex-swiss-ball-crunch': {
    steps: [
      'Lie with lower back supported comfortably on a stability ball, feet planted wide.',
      'Place fingertips lightly behind ears and gently extend torso over the curve of the ball.',
      'Contract your abs hard to curl shoulders upward, pause 1 second, and lower slowly.',
    ],
    commonMistake: 'Pulling forward on your neck with your hands instead of curling through your abs.',
  },
  'ex-swiss-ball-pike': {
    steps: [
      'Balance shins or tops of feet on the stability ball in a strong straight-arm plank.',
      'Brace core hard and smoothly tuck both knees inward toward your chest.',
      'Pause briefly squeezing lower abs, then roll legs slowly back out to full plank.',
    ],
    commonMistake: 'Rushing with momentum and swinging the ball erratically back and forth.',
  },

  // Specialty Gym Bars & Conditioning
  'ex-trap-bar-deadlift': {
    steps: [
      'Step centered inside the trap bar with feet hip-width and grip the neutral handles firmly.',
      'Drop hips slightly, pack lats down, keep chest tall, and flatten your back.',
      'Drive forcefully straight up through your legs to tall lockout, then hinge cleanly back down.',
    ],
    commonMistake: 'Letting your lower back round off the floor or jerking the handles suddenly.',
  },
  'ex-ez-bar-curl': {
    steps: [
      'Grip the angled inner or outer bends of the EZ bar to keep wrists comfortable.',
      'Keep elbows locked close to your sides and curl smoothly toward upper chest.',
      'Pause 1 second squeezing biceps, then lower under slow control to full arm extension.',
    ],
    commonMistake: 'Swinging hips forward to launch the bar up past the sticking point.',
  },
  'ex-ski-erg': {
    steps: [
      'Stand tall facing the Ski Erg with handles gripped overhead and knees slightly soft.',
      'Brace abs, hinge hips back, and pull both handles powerfully down past your thighs.',
      'Return smoothly tall reaching overhead as you reset rhythmically for the next stroke.',
    ],
    commonMistake: 'Pulling only with your arms instead of driving down with your hips, lats, and core.',
  },
  'ex-assault-bike': {
    steps: [
      'Adjust seat height so your leg retains a slight soft bend at the bottom of each pedal stroke.',
      'Grip moving handles lightly and sit tall with relaxed shoulders.',
      'Coordinate smooth alternating pushes and pulls with arms while driving steadily through the pedals.',
    ],
    commonMistake: 'Setting the seat way too low or relying only on legs while neglecting arm drive.',
  },
  'ex-stair-climber': {
    steps: [
      'Step onto the moving stairs placing your whole foot solidly on each step.',
      'Keep torso tall with only a subtle natural forward lean and rest hands lightly for balance.',
      'Drive evenly through glutes and quads with steady breathing across the full interval.',
    ],
    commonMistake: 'Draping body weight heavily onto the side rails to cheat the workload.',
  },

  // Foam Roller & Mobility
  'ex-foam-roller-thoracic': {
    steps: [
      'Lie back with the foam roller positioned horizontally across your mid-to-upper back.',
      'Support your head gently with fingers interlaced behind ears and knees bent flat.',
      'Exhale softly while gently arching upper back over the roller, moving smoothly one segment at a time.',
    ],
    commonMistake: 'Rolling deeply onto the unsupported lower lumbar spine.',
  },
  'ex-foam-roller-quad-glute': {
    steps: [
      'Rest one or both front thighs (or glutes) gently onto the foam roller supporting weight with arms.',
      'Roll slowly along the muscle belly from above the knee toward the hip.',
      'Pause 15–20 seconds on tender spots while taking slow relaxed breaths.',
    ],
    commonMistake: 'Speeding frantically back and forth over tight areas while holding tension.',
  },
  'ex-chest-shoulder-stretch': {
    steps: [
      'Stand tall and gently interlace fingers behind your lower back (or press palm against a wall).',
      'Draw shoulder blades together, lift your sternum softly, and relax your jaw and neck.',
      'Hold steady for 20–30 seconds breathing calmly into the front of your chest and shoulders.',
    ],
    commonMistake: 'Arching your lower back excessively or pushing past sharp joint discomfort.',
  },
  'ex-worlds-greatest-stretch': {
    steps: [
      'Step forward into a deep low lunge keeping your back leg long and strong.',
      'Drop your inside elbow smoothly toward your front instep to open hips.',
      'Rotate your chest open toward the front knee and reach that same arm straight toward the ceiling.',
    ],
    commonMistake: 'Rushing through the rotation without pausing to breathe into each end position.',
  },

  // Calisthenics & Strength Expansion
  'ex-sissy-squat': {
    steps: [
      'Stand tall with feet hip-width apart and hold a light support with one hand if needed.',
      'Rise onto the balls of your feet, keep hips and torso locked in a straight line, and lean backward while driving knees forward.',
      'Pause at maximum comfortable quad tension, then squeeze quads to pull smoothly back upright.',
    ],
    commonMistake: 'Bending sharply at the hips instead of maintaining a straight torso-to-thigh line.',
  },
  'ex-cossack-squat': {
    steps: [
      'Stand in a wide stance with toes angled gently outward and hands clasped in front of your chest.',
      'Shift your hips sideways and sink deep over one heel while keeping the straight leg’s toes turned up.',
      'Push powerfully through the bent leg to return to center and repeat smoothly on the opposite side.',
    ],
    commonMistake: 'Letting the working heel pop up or collapsing the chest toward the floor.',
  },
  'ex-lean-planche': {
    steps: [
      'Start in a strong high plank with hands turned slightly outward and elbows fully locked.',
      'Round/protract your upper back, tuck your pelvis slightly, and squeeze glutes tight.',
      'Shift your entire body forward until shoulders drift past your wrists and hold steady.',
    ],
    commonMistake: 'Bending the elbows or letting the lower back sag into an arch.',
  },
  'ex-skin-the-cat': {
    steps: [
      'Hang from the rings with straight arms, then tuck knees tightly toward your chest.',
      'Rotate slowly backward through an inverted hang until feet lower gently into a controlled stretch behind you.',
      'Reverse the motion smoothly back through inverted hang to the starting position.',
    ],
    commonMistake: 'Dropping quickly into the bottom shoulder stretch without building control first.',
  },
  'ex-superman-push-ups': {
    steps: [
      'Set up in a rigid push-up plank with hands planted directly beneath shoulders.',
      'Lower fast yet controlled, then drive explosively so both hands and toes lift clear off the floor.',
      'Extend arms and legs briefly into a streamlined flight shape, then land immediately with soft elbows.',
    ],
    commonMistake: 'Practicing reps on hard surfaces while fatigued or landing with locked elbows.',
  },
  'ex-single-leg-glute-bridge': {
    steps: [
      'Lie on your back with one knee bent, heel planted near your glute, and the other leg extended straight.',
      'Brace your core and drive through the planted heel to lift hips until thighs and torso align.',
      'Squeeze the working glute for one full second, then lower under control without letting hips twist.',
    ],
    commonMistake: 'Overarching the lower back to chase extra height instead of squeezing the glute.',
  },
  'ex-dumbbell-reverse-lunge': {
    steps: [
      'Stand tall holding dumbbells at your sides with shoulders packed down and chest lifted.',
      'Step smoothly backward onto the ball of your rear foot and lower until both knees approach 90°.',
      'Press firmly through your front heel to pull the rear foot back to standing.',
    ],
    commonMistake: 'Pushing heavily off the back toes or letting the front knee wobble inward.',
  },
  'ex-zottman-curl': {
    steps: [
      'Stand tall holding dumbbells with palms facing forward and elbows pinned close to your ribs.',
      'Curl smoothly up to shoulder height keeping wrists straight and shoulders down.',
      'Rotate palms to face downward at the top, then lower over 3 seconds under strict control.',
    ],
    commonMistake: 'Swinging the dumbbells upward or dropping the eccentric phase too fast.',
  },
  'ex-barbell-good-morning': {
    steps: [
      'Rest a light-to-moderate barbell securely across your upper back/traps with a tight upper back.',
      'Keep a soft fixed bend in your knees and hinge hips straight backward with a flat neutral spine.',
      'Stop when you feel a deep hamstring stretch near parallel, then drive hips forward to stand tall.',
    ],
    commonMistake: 'Rounding the lower back or bending the knees deeply like a squat.',
  },
  'ex-front-lever': {
    steps: [
      'Grip the pull-up bar slightly wider than shoulders with straight arms and pull shoulder blades down.',
      'Brace your core and glutes hard as you lift your body until horizontal beneath the bar.',
      'Hold your entire frame flat and still (scale to a tuck or straddle if needed) while breathing steadily.',
    ],
    commonMistake: 'Bending elbows to cheat leverage or letting hips pike/sag out of alignment.',
  },
  'ex-star-jumps': {
    steps: [
      'Start in a shallow athletic half-squat with hands near your shins and chest lifted.',
      'Explode vertically upward while spreading both arms and legs wide into an open star shape.',
      'Bring legs back beneath your hips and absorb the landing softly through bent knees.',
    ],
    commonMistake: 'Landing flat-footed with stiff knees between high-energy repetitions.',
  },

  // Push-Up Variations Expansion
  'ex-wide-push-ups': {
    steps: [
      'Start in a strong high plank with hands placed roughly 1.5× shoulder-width apart and core braced.',
      'Lower your chest smoothly until elbows reach about 90°, keeping shoulders packed away from ears.',
      'Press through your palms to return to full lockout without letting your hips sag.',
    ],
    commonMistake: 'Flaring elbows straight up toward your ears or dropping your head ahead of your chest.',
  },
  'ex-knee-push-ups': {
    steps: [
      'Kneel on a padded surface with hands slightly wider than shoulders and hips pressed forward into a straight line.',
      'Bend elbows at about a 45° angle and lower your chest smoothly toward the floor.',
      'Push firmly back up to straight arms while keeping glutes and abs engaged.',
    ],
    commonMistake: 'Sitting hips backward like a tabletop instead of keeping thighs in line with your torso.',
  },
  'ex-shoulder-tap-push-ups': {
    steps: [
      'Set up in a push-up plank with feet slightly wider than hip-width for anti-rotation stability.',
      'Perform one controlled push-up all the way back to a strong locked-out plank.',
      'Shift subtly and lift one hand to tap the opposite shoulder, alternating sides after each rep.',
    ],
    commonMistake: 'Rocking or twisting your hips noticeably every time a hand leaves the floor.',
  },
  'ex-spiderman-push-ups': {
    steps: [
      'Begin in a tight push-up plank with hands planted directly outside shoulder width.',
      'Lower your chest smoothly while simultaneously bringing one knee forward outside the same-side elbow.',
      'Press powerfully back up as you step that foot cleanly back to plank, then switch sides.',
    ],
    commonMistake: 'Dropping hips toward the floor or letting your lower back sag as the knee pulls up.',
  },
  'ex-one-arm-push-ups': {
    steps: [
      'Assume a wide foot stance for leverage, plant one palm under your chest center, and lock the free hand behind your back.',
      'Brace abs, glutes, and quads tightly to keep shoulders square as you lower under control.',
      'Drive aggressively through the working palm back to full arm extension without twisting open.',
    ],
    commonMistake: 'Rotating your chest skyward and cutting the depth short on the descent.',
  },
  'ex-scapula-push-ups': {
    steps: [
      'Hold a solid high plank with wrists stacked directly beneath shoulders and elbows locked straight.',
      'Let your chest sink gently toward the floor by pinching your shoulder blades together without bending elbows.',
      'Push the floor away to spread your shoulder blades wide and gently round your upper back at the top.',
    ],
    commonMistake: 'Bending the elbows or letting the lower back arch and sag during movement.',
  },

  // Planche & Advanced Calisthenics Skills
  'ex-full-planche': {
    steps: [
      'Set hands firmly shoulder-width apart with fingers turned slightly outward, elbows fully locked, and scapulae protracted.',
      'Tuck your pelvis subtly, squeeze glutes and legs tightly together, and lean shoulders well past your wrists.',
      'Hold your entire body rigid and parallel to the floor while keeping neck neutral and breathing controlled.',
    ],
    commonMistake: 'Bending the elbows or allowing hips to sag into an arch under load.',
  },
  'ex-straddle-planche': {
    steps: [
      'Plant hands securely with straight arms, actively rounded upper back, and strong forward shoulder lean.',
      'Lift hips to shoulder height while splitting straight legs wide into a flat, tension-filled straddle.',
      'Balance steadily without shrugging toward ears or letting knees soften.',
    ],
    commonMistake: 'Piking hips high above shoulder level instead of keeping a horizontal line.',
  },
  'ex-full-planche-push-up': {
    steps: [
      'Establish a rock-solid full planche with locked elbows, protracted shoulders, and tight glutes.',
      'Lower your chest forward and downward under slow control while maintaining full horizontal body tension.',
      'Press powerfully back up to straight arms without shifting weight back or dropping legs.',
    ],
    commonMistake: 'Letting feet dip to the floor or losing forward lean on the upward press.',
  },
  'ex-back-lever': {
    steps: [
      'Grip the bar firmly, tuck through an inverted hang, and smoothly lower your body behind you with straight arms.',
      'Pin upper back and lats tight while locking elbows straight (avoid forcing past bicep tendon tolerance).',
      'Extend hips and legs until completely horizontal facing the floor, holding tight glute and core tension.',
    ],
    commonMistake: 'Progressing to straight legs before building strong straight-arm elbow/bicep conditioning.',
  },
  'ex-human-flag': {
    steps: [
      'Grab a sturdy vertical pole with top hand overhand and bottom hand underhand (or rotated outward) slightly wider than shoulder height.',
      'Lock both arms straight—push aggressively through the bottom arm while pulling hard with the top arm.',
      'Brace obliques, lats, and glutes hard to suspend your entire body straight and sideways off the ground.',
    ],
    commonMistake: 'Bending the bottom elbow or twisting hips away from vertical alignment.',
  },
  'ex-bodyweight-russian-twist': {
    steps: [
      'Sit tall on the floor with knees bent and lean torso slightly back until your abs engage.',
      'Clasp hands in front of your chest while keeping your spine long and shoulders relaxed.',
      'Rotate smoothly side to side through your ribcage, tapping gently toward each hip.',
    ],
    commonMistake: 'Rounding the lower back and swinging only your arms without rotating your torso.',
  },
  'ex-decline-barbell-bench': {
    steps: [
      'Hook your legs securely into the decline bench pads and grip the bar slightly wider than shoulder width.',
      'Unrack steadily and lower the bar under control to the lower edge of your chest.',
      'Press forcefully back up along a smooth vertical path until elbows lock out.',
    ],
    commonMistake: 'Bouncing the bar off your chest or flaring elbows wide at 90°.',
  },
  'ex-machine-hip-abduction': {
    steps: [
      'Sit firmly against the backrest with the pads resting comfortably along the outside of your knees.',
      'Brace your core and press both legs smoothly outward squeezing your outer glutes.',
      'Pause briefly at full spread, then resist the weight back together under control.',
    ],
    commonMistake: 'Slamming the weight stack shut or leaning aggressively forward off the seat pad.',
  },
  'ex-machine-hip-adduction': {
    steps: [
      'Sit tall with knees set wide against the inner pads and grip the side handles lightly.',
      'Squeeze both knees smoothly together using your inner thighs without jerking.',
      'Pause briefly at center, then open slowly to a comfortable controlled stretch.',
    ],
    commonMistake: 'Using momentum to bounce knees open and shut rapidly.',
  },
  'ex-spider-curl': {
    steps: [
      'Lie chest-down on an incline bench with arms hanging straight beneath your shoulders holding an EZ bar.',
      'Keep elbows locked vertically beneath you as you curl the bar smoothly upward.',
      'Squeeze biceps hard for a beat at the top, then lower slowly to full straight-arm stretch.',
    ],
    commonMistake: 'Swinging elbows forward or lifting your chest off the bench to heave extra weight.',
  },
  'ex-barbell-rack-pull': {
    steps: [
      'Position safety pins in a power rack just below or at knee height and step close to the bar.',
      'Hinge firmly with a flat back, grip the bar tightly, and pack your lats downward.',
      'Drive hips forward powerfully to stand fully tall, then return the bar smoothly to the pins.',
    ],
    commonMistake: 'Overloading the bar and rounding the upper or lower back off the pins.',
  },
  'ex-power-clean': {
    steps: [
      'Set up over the barbell with shins vertical to close, flat spine, and arms straight.',
      'Drive legs through the floor smoothly, then violently extend hips, knees, and ankles as the bar passes mid-thigh.',
      'Shrug upward and whip elbows cleanly forward to catch the bar firmly across your front shoulders in a quarter squat.',
    ],
    commonMistake: 'Pulling early with bent arms instead of finishing the explosive hip extension.',
  },
  'ex-turkish-get-up': {
    steps: [
      'Lie on your back pressing one kettlebell straight up toward the ceiling with wrist neutral and same-side knee bent.',
      'Roll smoothly to your opposite forearm and tall hand, then bridge hips to sweep the straight leg back into a half-kneeling stance.',
      'Square your hips upright, drive firmly to standing keeping the arm stacked overhead, and reverse step-by-step to the floor.',
    ],
    commonMistake: 'Taking your eyes off the bell or bending the locked-out overhead elbow during transitions.',
  },
  'ex-seated-glute-stretch': {
    steps: [
      'Sit upright with legs bent and rest one ankle cleanly across the opposite lower thigh in a figure-4.',
      'Brace tall through your chest and plant hands behind you for gentle support.',
      'Draw your torso slightly closer toward the crossed shin until you feel a deep stretch through the outer glute.',
    ],
    commonMistake: 'Rounding your lower back instead of hinging forward with a lifted chest.',
  },
  'ex-hip-flexor-quad-stretch': {
    steps: [
      'Lie face down on a mat with a strap or rope looped snugly around one ankle or forefoot.',
      'Press the front of your hips gently downward into the floor to prevent lower-back arching.',
      'Pull the strap smoothly forward overhead to draw your heel closer to your glute and hold steadily.',
    ],
    commonMistake: 'Arching the lower back sharply instead of keeping pelvis neutral against the floor.',
  },
};
