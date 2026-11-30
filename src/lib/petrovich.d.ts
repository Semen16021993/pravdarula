declare module "petrovich" {
  type Person = { first?: string; middle?: string; last?: string; gender?: "male" | "female" | "androgynous" };
  function petrovich(person: Person, grammaticalCase: "genitive" | "dative"): Person;
  export default petrovich;
}