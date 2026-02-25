import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');
  
  // Create dietitians
  const dietitian1 = await prisma.dietitian.upsert({
    where: { email: 'dietitian@example.com' },
    update: {},
    create: {
      email: 'dietitian@example.com',
      password: await bcrypt.hash('password123', 10),
      name: 'Dr. Sarah Nutrition'
    }
  });
  
  // Create clients
  const clients = [
    { name: 'John Doe', email: 'john@example.com', goal: 'Lose 10 lbs', targetCalories: 1800 },
    { name: 'Jane Smith', email: 'jane@example.com', goal: 'Build muscle', targetCalories: 2200 },
    { name: 'Bob Wilson', email: 'bob@example.com', goal: 'Maintain weight', targetCalories: 2000 }
  ];
  
  for (const c of clients) {
    await prisma.client.upsert({
      where: { email: c.email },
      update: {},
      create: {
        email: c.email,
        password: await bcrypt.hash('password123', 10),
        name: c.name,
        goal: c.goal,
        targetCalories: c.targetCalories,
        dietitianId: dietitian1.id
      }
    });
  }
  
  const client1 = await prisma.client.findUnique({ where: { email: 'john@example.com' } });
  const client2 = await prisma.client.findUnique({ where: { email: 'jane@example.com' } });
  
  if (client1) {
    // Food logs for client 1
    for (let i = 0; i < 7; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      await prisma.foodLog.create({
        data: {
          clientId: client1.id,
          loggedAt: date,
          mealType: 'breakfast',
          description: 'Oatmeal with berries',
          calories: 350
        }
      });
      await prisma.foodLog.create({
        data: {
          clientId: client1.id,
          loggedAt: date,
          mealType: 'lunch',
          description: 'Grilled chicken salad',
          calories: 500
        }
      });
    }
    
    // Weight logs
    for (let i = 0; i < 5; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i * 7);
      await prisma.weightLog.create({
        data: {
          clientId: client1.id,
          loggedAt: date,
          weightKg: 85 - i * 0.5
        }
      });
    }
  }
  
  if (client2) {
    // Meal plan for client 2
    const mealPlan = await prisma.mealPlan.create({
      data: {
        clientId: client2.id,
        weekStartDate: new Date().toISOString().split('T')[0]
      }
    });
    
    for (let day = 0; day < 7; day++) {
      await prisma.dailyPlan.create({
        data: {
          mealPlanId: mealPlan.id,
          dayOfWeek: day,
          breakfast: day % 2 === 0 ? 'Eggs and toast' : 'Greek yogurt parfait',
          lunch: 'Chicken breast with rice',
          dinner: 'Salmon with vegetables',
          snacks: 'Protein shake',
          totalCalories: 2200
        }
      });
    }
  }
  
  console.log('Seeding complete!');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
