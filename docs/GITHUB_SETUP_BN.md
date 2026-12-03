# GitHub-এ Project Upload করার নিয়ম

<!-- File purpose: GITHUB SETUP BN documents the BloodBridge BD release, workflow, or verification process. -->

## ১. GitHub repository তৈরি

GitHub-এ `BloodBridge-BD` নামে একটি নতুন repository তৈরি করো। এটি repository owner-এর ব্যক্তিগত project। Collaborator access শুধু প্রয়োজন অনুযায়ী owner দেবেন। Repository তৈরির সময় README, `.gitignore` বা License automatically add করবে না—এই project-এ প্রয়োজনীয় ফাইল আগে থেকেই আছে।

## ২. Mac Terminal থেকে প্রথম upload

```bash
cd /Applications/XAMPP/xamppfiles/htdocs/BloodBridge_BD
git init -b main
git status
git add .
git commit -m "Initial working prototype of BloodBridge BD"
git remote add origin https://github.com/YOUR_USERNAME/BloodBridge-BD.git
git remote -v
git push -u origin main
```

`YOUR_USERNAME`-এর জায়গায় নিজের GitHub username বসাবে।

## ৩. Repository access

বর্তমান maintainer: `MSHLIKHON`। Access দেখতে `Settings > Collaborators` ব্যবহার করো। ব্যক্তিগত database configuration বা password কখনো push করবে না।

## ৪. পরবর্তী কাজের নিয়ম

কাজ শুরু করার আগে latest code নাও:

```bash
git switch main
git pull origin main
```

নিজের কাজের জন্য branch তৈরি করো:

```bash
git switch -c feature/task-name
```

কাজ শেষ হলে:

```bash
git status
git add .
git commit -m "Describe the real change clearly"
git push -u origin feature/task-name
```

পরিবর্তন যাচাই করে GitHub Pull Request থেকে owner নিজেই main branch-এ merge করতে পারবেন।

## ভালো commit message-এর উদাহরণ

- `Add donor profile validation`
- `Fix request edit navigation`
- `Improve location search suggestions`
- `Update XAMPP setup instructions`
- `Add dashboard screenshots`

এক commit-এ একটি নির্দিষ্ট কাজ রাখার চেষ্টা করো। পুরোনো তারিখ দিয়ে commit বা কাজ না করে activity তৈরি করবে না।

## Presentation-এর আগে checklist

- README-তে project overview এবং setup instructions আছে
- Commit message পরিষ্কার
- বাকি কাজ এবং release limitations পরিষ্কারভাবে লেখা আছে
- Running project-এর real screenshot আছে
- Repository-তে password বা real medical data নেই
- অন্য computer-এ README অনুসরণ করে project চালানো যায়
