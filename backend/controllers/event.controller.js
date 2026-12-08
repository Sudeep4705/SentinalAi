import  { PrismaClient }  from "@prisma/client"
const prisma = new PrismaClient();

function generateEvents(){
  const dayTypes = ["BADGE_SUCCESS"];
  const nightTypes = ["BADGE_SUCCESS","BADGE_FAIL", "FENCE_ALERT", "TRESSPASSING"];
  const zones = ["Main Gate","North Fence","Server Room","Warehouse"]
  const events = [];
  const base = new Date();
  base.setDate(base.getDate() - 1);
  for (let i = 0; i < 2; i++) {
    const t = new Date(base);
    t.setUTCHours(12, 30 + i * 60, 0, 0); 
    events.push({
      type: dayTypes[Math.floor(Math.random() * dayTypes.length)],
      timestamp: t,
      isNight: false,
      location: { lat: 12.97 + Math.random() * 0.01, lng: 77.59 + Math.random() * 0.01 },
      zone:zones[Math.floor(Math.random()* zones.length)]
    });
  }
  for (let i = 0; i < 8; i++) {
    const t = new Date(base);
    t.setUTCHours(17, 30 + i * 45, 0, 0); 
    events.push({
      type: nightTypes[Math.floor(Math.random() * nightTypes.length)],
      timestamp: t,
      isNight: true,
      location: { lat: 12.97 + Math.random() * 0.01, lng: 77.59 + Math.random() * 0.01 },
      zone:zones[Math.floor(Math.random()* zones.length)]
    });
  }
  return events;
}

module.exports.event = async(req,res)=>{
    try{
        const events = generateEvents()
        // console.log(events);
        res.json(events)
    }catch(error){
        res.status(500).json({error:error.message})
    }
}