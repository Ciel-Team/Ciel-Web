// Mood definitions and artwork colors from Ciel’s Android mood shelf.
export const LIVE_MOODS = [
  {"id":"ENERGY","title":"Energy","line":"Loud, fast songs that keep you going.","params":"ggMPOg1uX2lRZUZiMnNrQnJW","words":[],"background":"#1EBD38","stroke":"#E2F6A2","duration":3000,"eyebrow":"#E8FF9C"},
  {"id":"RELAX","title":"Relax","line":"Soft, easy music to help you unwind.","params":"ggMPOg1uX1JOQWZFeDByc2Jm","words":["unwind","peaceful","relaxing","laidback"],"background":"#31AFF3","stroke":"#B4E9FF","duration":5600,"eyebrow":"#D6F3FF"},
  {"id":"FEELING_BLUE","title":"Blue","line":"Songs for when it’s that kind of day.","params":"ggMPOg1uX0JLQ0gySWZKZVY1","words":["sad","melanchol","lonely"],"background":"#253AB2","stroke":"#6CC4FF","duration":3700,"eyebrow":"#A9DBFF"},
  {"id":"FEEL_GOOD","title":"Feel good","line":"Sunny, upbeat tracks to brighten things.","params":"ggMPOg1uXzZQbDB5eThLRTQ3","words":[],"background":"#F2A900","stroke":"#FFE8A0","duration":4000,"eyebrow":"#FFF27A"},
  {"id":"FOCUS","title":"Focus","line":"Even, steady music for deep work.","params":"ggMPOg1uX0NvNGNhWThMYWRh","words":[],"background":"#F28400","stroke":"#FFD6A4","duration":3600,"eyebrow":"#FFE2B8"},
  {"id":"HEARTBREAK","title":"Heartbreak","line":"Songs for getting over someone.","params":"ggMPOg1uX0JLQ0gySWZKZVY1","words":["heartbreak","breakup","break-up","broken","heartache"],"background":"#EA3520","stroke":"#FFA690","duration":2700,"eyebrow":"#FFC9BC"},
  {"id":"LOVE","title":"Love","line":"Songs for when you’re smitten.","params":"ggMPOg1uX0FzQ2FhZWtUY211","words":[],"background":"#F34CA0","stroke":"#FFB8DC","duration":1700,"eyebrow":"#FFD0EA"},
  {"id":"AFTER_HOURS","title":"After hours","line":"Smooth late-night music for quiet streets.","params":"ggMPOg1uX1JOQWZFeDByc2Jm","words":["deep grooves","electronic","jazz","r&b"],"background":"#3A1F78","stroke":"#C9B6FF","duration":4500,"eyebrow":"#C9B6FF"},
  {"id":"ALONE_TIME","title":"Me time","line":"Gentle songs for some time alone.","params":"ggMPOg1uX1JOQWZFeDByc2Jm","words":["mellow","acoustic","laidback"],"background":"#2C6E8C","stroke":"#A9E2F5","duration":4000,"eyebrow":"#A9E2F5"},
  {"id":"CHILL","title":"Chill","line":"Relaxed music for taking it slow.","params":"ggMPOg1uX1JOQWZFeDByc2Jm","words":["chill","chilled"],"background":"#138A86","stroke":"#A6F0E6","duration":5000,"eyebrow":"#A6F0E6"},
  {"id":"COMMUTING","title":"On the way","line":"Something good for the journey.","params":"ggMPOg1uX044Z2o5WERLckpU","words":[],"background":"#17855F","stroke":"#A8EFD0","duration":2400,"eyebrow":"#A8EFD0"},
  {"id":"EATING_COOKING","title":"Cooking and dinner","line":"Cosy music for the stove and the table.","params":"ggMPOg1uX1JOQWZFeDByc2Jm","words":["coffee","soul","jazz","r&b"],"background":"#D9621A","stroke":"#FFD3A8","duration":3200,"eyebrow":"#FFD3A8"},
  {"id":"EVENING","title":"Evening","line":"Soft songs to ease out of the day.","params":"ggMPOg1uX1JOQWZFeDByc2Jm","words":["unwind","acoustic","laidback","jazz"],"background":"#2A3A8C","stroke":"#B8C6FF","duration":6000,"eyebrow":"#B8C6FF"},
  {"id":"FITNESS","title":"Workout","line":"Heavy-hitters for one more rep.","params":"ggMPOg1uX09LWkhnTjRGRUJh","words":["gym","cardio","essentials"],"background":"#8DB014","stroke":"#EFFFA8","duration":2000,"eyebrow":"#EFFFA8"},
  {"id":"GAMING","title":"Gaming","line":"Music to play games to.","params":"ggMPOg1uX3NmUVV4Vzl3WGQ0","words":[],"background":"#239A2A","stroke":"#B8FFB0","duration":6000,"eyebrow":"#B8FFB0"},
  {"id":"HOME","title":"At home","line":"Easy music for staying in.","params":"ggMPOg1uX1JOQWZFeDByc2Jm","words":["coffee shop","chill pop","laidback"],"background":"#0E8A6C","stroke":"#A8F2DB","duration":4000,"eyebrow":"#A8F2DB"},
  {"id":"MORNING","title":"Morning","line":"Cheerful songs to get the day going.","params":"ggMPOg1uXzZQbDB5eThLRTQ3","words":["happy","confident","pop"],"background":"#F08C1A","stroke":"#FFE2A6","duration":5000,"eyebrow":"#FFE2A6"},
  {"id":"MOTIVATION","title":"Motivation","line":"Big songs to get you moving.","params":"ggMPOg1uX2lRZUZiMnNrQnJW","words":["motivation","power","beast"],"background":"#C01E4A","stroke":"#FFB3C6","duration":1800,"eyebrow":"#FFB3C6"},
  {"id":"OUTDOORS","title":"Outdoors","line":"Songs for open skies and long walks.","params":"ggMPOg1uX09LWkhnTjRGRUJh","words":["outdoor","running"],"background":"#4C8A1E","stroke":"#D4F5A8","duration":6000,"eyebrow":"#D4F5A8"},
  {"id":"PARTY","title":"Party","line":"Songs that keep the dance floor full.","params":"ggMPOg1uX0pmQ0s2V0JRclZs","words":[],"background":"#C2287A","stroke":"#FFC0E0","duration":3000,"eyebrow":"#FFC0E0"},
  {"id":"SLEEP","title":"Sleep","line":"Quiet, soothing sounds for falling asleep.","params":"ggMPOg1uX1MxaFQ3Z0JMZkN4","words":[],"background":"#26266E","stroke":"#C2C6FF","duration":4500,"eyebrow":"#C2C6FF"},
  {"id":"SOCIAL","title":"Get-together","line":"Songs the whole room can sing.","params":"ggMPOg1uX0pmQ0s2V0JRclZs","words":["party today","chill party","throwback"],"background":"#E0507A","stroke":"#FFD0DE","duration":3000,"eyebrow":"#FFD0DE"},
  {"id":"SPORTS","title":"Sports","line":"Big-match energy from kickoff to whistle.","params":"ggMPOg1uX2lRZUZiMnNrQnJW","words":["beast","power","hip-hop"],"background":"#1C6CD0","stroke":"#B8D8FF","duration":3000,"eyebrow":"#B8D8FF"},
  {"id":"SUMMERTIME","title":"Summer","line":"Warm-weather songs for long days.","params":"ggMPOg1uXzZQbDB5eThLRTQ3","words":["dance","kicking back","feel-good pop"],"background":"#FF8C00","stroke":"#FFE6A8","duration":8000,"eyebrow":"#FFE6A8"},
  {"id":"HOLIDAY","title":"Holidays","line":"Seasonal favourites for the holidays.","params":"ggMPOg1uXzZQbDB5eThLRTQ3","words":["throwback","happy"],"background":"#C62828","stroke":"#FFC8C8","duration":8000,"eyebrow":"#FFC8C8"},
  {"id":"WEEKEND","title":"Weekend","line":"Easygoing music for days off.","params":"ggMPOg1uX0pmQ0s2V0JRclZs","words":["party today","dance"],"background":"#7A3CC2","stroke":"#E2CCFF","duration":2400,"eyebrow":"#E2CCFF"},
  {"id":"WELLBEING","title":"Wellbeing","line":"Calm sounds for yoga and mindfulness.","params":"ggMPOg1uX1JOQWZFeDByc2Jm","words":["mindfulness","meditation","yoga"],"background":"#36A98A","stroke":"#C6F7E6","duration":5000,"eyebrow":"#C6F7E6"},
  {"id":"WORK","title":"Work","line":"Unobtrusive instrumentals to get through the list.","params":"ggMPOg1uX0NvNGNhWThMYWRh","words":["flow","instrumental","reading"],"background":"#3E63C9","stroke":"#C4D2FF","duration":2000,"eyebrow":"#C4D2FF"},
] as const;

export type LiveMood = (typeof LIVE_MOODS)[number];
export type LiveMoodId = LiveMood["id"];
