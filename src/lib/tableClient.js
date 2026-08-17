const { TableClient } = require("@azure/data-tables");

const TABLE_NAME = "Responses";

const clientPromises = new Map();

// Reuses the Function App's own storage connection (AzureWebJobsStorage,
// already pointed at the semanticinteroperability account) rather than
// requiring a second connection-string app setting for the same account.
// Table name is parameterised so other survey variants (e.g. the Ceres
// internal-expert survey) can land in their own table on the same account.
function getTableClient(tableName = TABLE_NAME) {
  if (!clientPromises.has(tableName)) {
    const connectionString = process.env.AzureWebJobsStorage;
    const client = TableClient.fromConnectionString(connectionString, tableName);
    const promise = client
      .createTable()
      .catch((err) => {
        if (err.statusCode !== 409) throw err; // 409 = table already exists
      })
      .then(() => client);
    clientPromises.set(tableName, promise);
  }
  return clientPromises.get(tableName);
}

module.exports = { getTableClient, TABLE_NAME };
