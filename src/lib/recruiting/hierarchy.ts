export type HierarchyRecruiter = {
  stageName: string;
  realName: string;
};

export type HierarchyTeam = {
  stageName: string;
  realName: string;
  recruiters: string[];
};

export type HierarchyManager = {
  stageName: string;
  realName: string;
  teams: HierarchyTeam[];
};

export type HierarchyOffice = {
  code: "nis" | "belgrade";
  name: string;
  managers: HierarchyManager[];
};

export type Hierarchy = {
  offices: HierarchyOffice[];
};

/** Real names already confirmed for an exact stage name. Similar names are not merged. */
const REAL_NAMES: Record<string, string> = {
  "Ross Hall": "Stefan Stancul",
  "Ema Ross": "Jelena Sarunac",
  "Hugo Jensen": "Ivan Radosavovic",
  "Damon Black": "Andrej Simic",
  "Lana Brooks": "Iva Jovanovic",
  "Ray Stinson": "Kirill Krivonosov",
  "Shane Hillson": "Aleksa Curcic",
  "Zoe Walker": "Zvezdana Cekerevac",
  "Kane Brown": "Relja Sekulic",
  "Blake Hill": "Danilo Drakulic",
  "Daniel McHugh": "Danijel Cucanic",
  "Austin Smith": "Nemanja Vlatkovic",
  "Jake Lawson": "Uroš Mitrović",
  "Alexis Murphy": "Aleksandar Veljkovic",
  "Trey Parker": "Luka Piper",
  "Bella Rose": "Sara Kuzeljevic",
  "Tommy Martinez": "Vuk Pavlovic",
  "Mimi June": "Mia Barberić",
  "Frankie Smith": "Strahinja Vojinovic",
  "Chris Redfield": "Aleksa Milenkovic",
  "Zane Smith": "Esam Ali",
  "Steve Stone": "Ilija Cortic",
  "Dylan Drake": "Dušan Durman",
  "Dave Reed": "Aleksa Belosevic",
  "Mario Jones": "Aleksa Rakic",
  "Mark White": "Marko Karadzic",
  "Henry Allen": "Ali Alaswed",
  "Cliff Burton": "Dusan Radenkovic",
  "Ena Crowe": "Jelena Susic",
  "Richard Smith": "Luka Rajovic",
  "Leo Hills": "Ognjen Pejic",
  "Mason Hill": "Mihajlo Nonkovic",
  "Nicholas Cooper": "Nikola Zec",
  "Jackie Accardo": "Vukan Vujovic",
};

function person(stageName: string, realName = ""): { stageName: string; realName: string } {
  return { stageName, realName: realName || REAL_NAMES[stageName] || "" };
}

function team(stageName: string, recruiters: string[], realName = ""): HierarchyTeam {
  return { stageName, realName: realName || REAL_NAMES[stageName] || "", recruiters };
}

export const DEFAULT_HIERARCHY: Hierarchy = {
  offices: [
    {
      code: "nis",
      name: "Niš",
      managers: [
        {
          ...person("Aleksa", "Aleksa Milenkovic"),
          teams: [
            team("Greg Stone", ["Cody Cooper", "Monica Reed", "Phill Smith", "Rudy Jones", "Rush Calvin", "Skylar Morgan"], "Goran Stojanovic"),
            team("Hunter Davis", ["Adam White", "Andrew Francis", "Betty Smith", "Charlie Smith", "James Brown", "John Brown", "Kyle Butler", "Lola Adams", "Nathan Hill", "Sarah Hill", "Frank Adams", "Evelin Adams"], "Nemanja Belegic"),
            team("Paul Allen", ["Ethan Reed", "Kris Bennett", "Liam Johnson", "Stella Collins", "Tyrone O'Neill", "Winston Stone", "Carter Walker"], "Pavle Zdraljevic"),
            team("Riley Freeman", ["Alicia Adams", "Hazel Davis", "Jessie Smith", "Laura Jones", "Milo Jones", "Nancy Jones", "Walter Travis"], "Mateja Mitrovic"),
          ],
        },
        {
          ...person("Stacy", "Snezana Arsic"),
          teams: [
            team("Derrick Adams", ["Kevin Smith", "Luke Adams", "Shawn Michaels", "Sophia Key", "Logan Fisher", "Michael Reed"], "Stefan Lilic"),
            team("Diego Alvarez", ["Gary Reed", "Gabriela Louis", "Noah Davis", "Sam Ford", "Gigi Miller", "Justin Weembly"], "Teodor Mitrovic"),
            team("Luca Davis", ["Duke Davis", "Jenny McQueen", "Levi Taylor", "Tom Ford", "Ryan Butler", "Jason Boyd"], "Jovan Mitic"),
            team("Peter Cook", ["Ashley Thomas", "Dan Brown", "Alex Cook", "Jerry Miller", "Dustin Baker"], "Nikola Mitic"),
            team("Zack Barron", ["Freddie White", "Nadia Thompson", "Nolan Smith", "Sonny Hayes", "Victor Evans", "Larry Davis"], "Aleksa Jeremic"),
          ],
        },
      ],
    },
    {
      code: "belgrade",
      name: "Belgrade",
      managers: [
        {
          ...person("Ross Hall"),
          teams: [
            team("Ema Ross", ["Steff Wolf", "Lana Brooks", "Ray Stinson", "Shane Hillson", "Zoe Walker", "Kane Brown", "Blake Hill", "Daniel McHugh"]),
            team("Hugo Jensen", ["Austin Smith", "Jake Lawson", "Alexis Murphy", "Trey Parker", "Bella Rose", "Tommy Martinez", "Mimi June", "Frankie Smith", "Chris Redfield"]),
            team("Damon Black", ["Zane Smith", "Steve Stone", "Dylan Drake", "Dave Reed", "Abel Smith", "Harry Smith", "Mario Jones", "Mark White", "Henry Allen", "Cliff Burton", "Tristan Thomas"]),
            team("Millise Scavelli", ["Ena Crowe", "Richard Smith", "Leo Hills", "Mason Hill", "Payton Deck", "Nicholas Cooper", "William Smith", "Jackie Accardo"]),
          ],
        },
      ],
    },
  ],
};

export function slug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export type FlatManager = {
  id: string;
  fullName: string;
  realName: string;
  officeId: string;
  officeName: string;
  officeCode: "nis" | "belgrade";
};

export type FlatTeamLeader = {
  id: string;
  fullName: string;
  realName: string;
  managerId: string;
  officeName: string;
  members: string[];
};

export type FlatOffice = {
  id: string;
  code: "nis" | "belgrade";
  name: string;
};

export type FlatHierarchy = {
  offices: FlatOffice[];
  managers: FlatManager[];
  teamLeaders: FlatTeamLeader[];
  recruiters: HierarchyRecruiter[];
};

export function flattenHierarchy(hierarchy: Hierarchy = DEFAULT_HIERARCHY): FlatHierarchy {
  const offices: FlatOffice[] = [];
  const managers: FlatManager[] = [];
  const teamLeaders: FlatTeamLeader[] = [];
  const recruiters: HierarchyRecruiter[] = [];

  for (const office of hierarchy.offices) {
    const officeId = `office-${office.code}`;
    offices.push({ id: officeId, code: office.code, name: office.name });
    for (const manager of office.managers) {
      const managerId = `mgr-${slug(manager.stageName)}`;
      managers.push({
        id: managerId,
        fullName: manager.stageName,
        realName: manager.realName,
        officeId,
        officeName: office.name,
        officeCode: office.code,
      });
      for (const group of manager.teams) {
        teamLeaders.push({
          id: `tl-${slug(group.stageName)}`,
          fullName: group.stageName,
          realName: group.realName,
          managerId,
          officeName: office.name,
          members: group.recruiters,
        });
        for (const stageName of group.recruiters) {
          recruiters.push(person(stageName));
        }
      }
    }
  }

  return { offices, managers, teamLeaders, recruiters };
}
