import type { ExerciseId } from './exercise'

export const muscles = {
  chest:'Chest', shoulders:'Shoulders', biceps:'Biceps', triceps:'Triceps',
  forearms:'Forearms', abs:'Abdominals', obliques:'Obliques', quads:'Quadriceps',
  calves:'Calves', traps:'Trapezius', lats:'Lats', lowerBack:'Lower back',
  glutes:'Glutes', hamstrings:'Hamstrings', adductors:'Adductors',
} as const
export type Muscle = keyof typeof muscles

type Lesson = {name:string; equipment:string; targets:readonly Muscle[]; steps:readonly string[]; coaching?:ExerciseId}

export const lessons: readonly Lesson[] = [
  {name:'Push-up', equipment:'Bodyweight', targets:['chest','triceps','shoulders'], steps:['Set your hands near shoulder width and extend your legs.', 'Lower your chest by bending your elbows.', 'Press back up while keeping your hips in line with your shoulders.'], coaching:'pushup'},
  {name:'Dumbbell bench press', equipment:'Dumbbells + bench', targets:['chest','triceps'], steps:['Lie on the bench with both feet supported.', 'Lower the weights to either side of your chest.', 'Press the weights back up with control.'], coaching:'bench'},
  {name:'Dumbbell shoulder press', equipment:'Dumbbells', targets:['shoulders','triceps'], steps:['Start with the weights at shoulder height.', 'Press overhead while keeping your torso steady.', 'Lower slowly to shoulder height.']},
  {name:'Lateral raise', equipment:'Dumbbells', targets:['shoulders'], steps:['Hold the weights at your sides with elbows slightly bent.', 'Raise your arms out to the sides to a comfortable height.', 'Lower without swinging.']},
  {name:'Biceps curl', equipment:'Dumbbells', targets:['biceps'], steps:['Stand tall and let your arms hang beside you.', 'Bend your elbows while keeping your upper arms steady.', 'Lower the weights with control.'], coaching:'curl'},
  {name:'Hammer curl', equipment:'Dumbbells', targets:['biceps','forearms'], steps:['Hold the weights with your palms facing each other.', 'Bend your elbows without swinging your torso.', 'Lower to the start position.']},
  {name:'Triceps pressdown', equipment:'Cable', targets:['triceps'], steps:['Hold the handle with elbows near your sides.', 'Straighten your arms to press the handle down.', 'Return slowly while keeping your upper arms steady.']},
  {name:'Farmer carry', equipment:'Dumbbells', targets:['forearms','traps','obliques'], steps:['Hold a weight in each hand and stand tall.', 'Walk at a steady pace, keeping the weights close to your sides.', 'Set both weights down with control.']},
  {name:'Dead bug', equipment:'Bodyweight', targets:['abs'], steps:['Lie on your back with arms up and knees bent above your hips.', 'Slowly reach one arm and the opposite leg away.', 'Return and switch sides while keeping your trunk steady.']},
  {name:'Side plank', equipment:'Bodyweight', targets:['obliques','abs'], steps:['Lie on your side with your elbow below your shoulder.', 'Lift your hips to line up your shoulders, hips, and legs.', 'Breathe steadily and lower with control.']},
  {name:'Bodyweight squat', equipment:'Bodyweight', targets:['quads','glutes','adductors'], steps:['Stand with feet at a comfortable width.', 'Bend the knees and hips to lower within a comfortable range.', 'Push through your feet to stand.'], coaching:'squat'},
  {name:'Reverse lunge', equipment:'Bodyweight', targets:['quads','glutes'], steps:['Step back and bend both knees within a comfortable range.', 'Keep your front foot grounded.', 'Press through the front foot and return to standing.'], coaching:'lunge'},
  {name:'Standing calf raise', equipment:'Bodyweight', targets:['calves'], steps:['Stand tall and use a support for balance if needed.', 'Lift both heels slowly.', 'Lower your heels with control.']},
  {name:'Dumbbell shrug', equipment:'Dumbbells', targets:['traps'], steps:['Hold the weights by your sides.', 'Raise your shoulders toward your ears.', 'Lower your shoulders slowly.']},
  {name:'Lat pulldown', equipment:'Cable machine', targets:['lats','biceps'], steps:['Sit with thighs secured and grip the bar overhead.', 'Drive your elbows down and bring the bar toward your upper chest.', 'Let your arms extend slowly.']},
  {name:'One-arm dumbbell row', equipment:'Dumbbell + bench', targets:['lats','biceps','traps'], steps:['Support one hand on a bench and let the weight hang.', 'Pull your elbow toward your hip while keeping your torso steady.', 'Lower the weight with control.'], coaching:'row'},
  {name:'Bird dog', equipment:'Bodyweight', targets:['lowerBack','glutes','abs'], steps:['Start on your hands and knees.', 'Reach one arm and the opposite leg out while keeping your hips level.', 'Return and switch sides.']},
  {name:'Glute bridge', equipment:'Bodyweight', targets:['glutes','hamstrings'], steps:['Lie on your back with knees bent and feet flat.', 'Press through your feet and lift your hips.', 'Lower your hips slowly.']},
  {name:'Romanian deadlift', equipment:'Dumbbells', targets:['hamstrings','glutes'], steps:['Stand with weights near the front of your thighs.', 'Soften your knees and hinge at the hips, keeping the weights close.', 'Return to standing with control.'], coaching:'deadlift'},
  {name:'Side-lying leg adduction', equipment:'Bodyweight', targets:['adductors'], steps:['Lie on your side with your top foot planted in front.', 'Lift your bottom leg slightly off the floor.', 'Lower it slowly and repeat on the other side.']},
]



