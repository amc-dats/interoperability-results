const { TableClient } = require("@azure/data-tables");

const TABLE_NAME = "Responses";

let clientPromise;

// Reuses the Function App's own storage connection (AzureWebJobsStorage,
// already pointed at the semanticinteroperability account) rather than
// requiring a second connection-string app setting for the same account.
function getTableClient() {
  if (!clientPromise) {
    const connectionString = process.env.AzureWebJobsStorage;
    const client = TableClient.fromConnectionString(connectionString, TABLE_NAME);
    clientPromise = client
      .createTable()
      .catch((err) => {
        if (err.statusCode !== 409) throw err; // 409 = table already exists
      })
      .then(() => client);
  }
  return clientPromise;
}

module.exports = { getTableClient, TABLE_NAME };
