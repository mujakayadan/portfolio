"""Deploy the public call service from the portfolio checkout."""

import json
import os
import urllib.request
from pathlib import Path
import boto3

ROOT = Path(__file__).parent
STACK = "portfolio-voice"
REGION = "us-east-1"
KEY = "/portfolio/call/scribe"


def package():
    req = urllib.request.Request(
        "https://api.yarba.app/api/v1/public/portfolio/content",
        headers={"X-Portfolio-Site-Token": os.environ["YARBA_PORTFOLIO_TOKEN"]},
    )
    with urllib.request.urlopen(req, timeout=12) as response:
        data = json.load(response)
    notes = [
        p["name"] + " — " + p["bullet_points"][0][:260]
        for p in data["projects"]
        if p["bullet_points"]
    ]
    notes.extend(
        f"{job['job_title']} at {job['company']} ({job['time']}) {job['responsibilities'][0][:260]}"
        for job in data["work_experience"]
    )
    notes.extend(g["category"] + ": " + ", ".join(g["skills"]) for g in data["skills"])
    answers = json.loads((ROOT / "answers.json").read_text(encoding="utf8"))
    for key, text in answers.items():
        path = Path("public/persona/replies") / key
        assert path.with_suffix(".mp3").is_file()
        assert (
            json.loads(path.with_suffix(".json").read_text(encoding="utf8"))["text"]
            == text
        )
    return (
        (ROOT / "handler.py")
        .read_text(encoding="utf8")
        .replace("ANSWERS = {}  # packaged", "ANSWERS = " + repr(answers))
        .replace("SOURCES = []  # packaged", "SOURCES = " + repr(notes))
    )


def resource(kind, **props):
    return {"Type": "AWS::" + kind, "Properties": props}


def template(source):
    api = {"Ref": "Api"}
    function = {"Fn::GetAtt": ["Turn", "Arn"]}
    actions = [
        {
            "Effect": "Allow",
            "Action": ["dynamodb:UpdateItem"],
            "Resource": {"Fn::GetAtt": ["Quota", "Arn"]},
        },
        {
            "Effect": "Allow",
            "Action": ["ssm:GetParameter"],
            "Resource": {
                "Fn::Sub": "arn:aws:ssm:${AWS::Region}:${AWS::AccountId}:parameter"
                + KEY
            },
        },
        {
            "Effect": "Allow",
            "Action": ["bedrock:InvokeModel"],
            "Resource": [
                {
                    "Fn::Sub": "arn:aws:bedrock:us-east-1:${AWS::AccountId}:inference-profile/us.amazon.nova-micro-v1:0"
                },
                "arn:aws:bedrock:us-*::foundation-model/amazon.nova-micro-v1:0",
            ],
        },
        {
            "Effect": "Allow",
            "Action": ["logs:CreateLogStream", "logs:PutLogEvents"],
            "Resource": {"Fn::GetAtt": ["Logs", "Arn"]},
        },
    ]
    resources = {
        "Quota": resource(
            "DynamoDB::Table",
            BillingMode="PAY_PER_REQUEST",
            AttributeDefinitions=[{"AttributeName": "id", "AttributeType": "S"}],
            KeySchema=[{"AttributeName": "id", "KeyType": "HASH"}],
            TimeToLiveSpecification={"AttributeName": "expiresAt", "Enabled": True},
        ),
        "Logs": resource(
            "Logs::LogGroup",
            LogGroupName="/aws/lambda/portfolio-voice-turn",
            RetentionInDays=7,
        ),
        "Role": resource(
            "IAM::Role",
            AssumeRolePolicyDocument={
                "Version": "2012-10-17",
                "Statement": [
                    {
                        "Effect": "Allow",
                        "Principal": {"Service": "lambda.amazonaws.com"},
                        "Action": "sts:AssumeRole",
                    }
                ],
            },
            Policies=[
                {
                    "PolicyName": "CallOnly",
                    "PolicyDocument": {"Version": "2012-10-17", "Statement": actions},
                }
            ],
        ),
        "Turn": resource(
            "Lambda::Function",
            FunctionName="portfolio-voice-turn",
            Runtime="python3.13",
            Code={"ZipFile": source},
            Handler="index.handler",
            MemorySize=512,
            Timeout=16,
            Role={"Fn::GetAtt": ["Role", "Arn"]},
            Environment={"Variables": {"TABLE": {"Ref": "Quota"}}},
        ),
        "Api": resource(
            "ApiGatewayV2::Api",
            Name=STACK,
            ProtocolType="HTTP",
            CorsConfiguration={
                "AllowOrigins": [
                    "https://mujakayadan.com",
                    "https://www.mujakayadan.com",
                ],
                "AllowMethods": ["POST"],
                "AllowHeaders": ["Content-Type", "X-Call-Session", "X-Call-Topic"],
                "MaxAge": 600,
            },
        ),
        "Integration": resource(
            "ApiGatewayV2::Integration",
            ApiId=api,
            IntegrationType="AWS_PROXY",
            IntegrationUri=function,
            PayloadFormatVersion="2.0",
            TimeoutInMillis=17500,
        ),
        "Route": resource(
            "ApiGatewayV2::Route",
            ApiId=api,
            RouteKey="POST /turn",
            Target={"Fn::Join": ["", ["integrations/", {"Ref": "Integration"}]]},
        ),
        "Stage": resource(
            "ApiGatewayV2::Stage",
            ApiId=api,
            StageName="$default",
            AutoDeploy=True,
            DefaultRouteSettings={"ThrottlingBurstLimit": 4, "ThrottlingRateLimit": 1},
        ),
        "Invoke": resource(
            "Lambda::Permission",
            Action="lambda:InvokeFunction",
            FunctionName=function,
            Principal="apigateway.amazonaws.com",
            SourceArn={
                "Fn::Sub": "arn:aws:execute-api:${AWS::Region}:${AWS::AccountId}:${Api}/*/POST/turn"
            },
        ),
    }
    resources["Quota"]["DeletionPolicy"] = "Retain"
    return {
        "Resources": resources,
        "Outputs": {"URL": {"Value": {"Fn::Sub": "${Api.ApiEndpoint}/turn"}}},
    }


def deploy():
    cf = boto3.client("cloudformation", region_name=REGION)
    ssm = boto3.client("ssm", region_name=REGION)
    body = json.dumps(template(package()), ensure_ascii=False)
    cf.validate_template(TemplateBody=body)
    try:
        ssm.get_parameter(Name=KEY)
    except ssm.exceptions.ParameterNotFound:
        ssm.put_parameter(
            Name=KEY,
            Type="SecureString",
            Value=os.environ["ELEVENLABS_API_KEY"],
            Overwrite=False,
        )
    options = dict(StackName=STACK, TemplateBody=body, Capabilities=["CAPABILITY_IAM"])
    try:
        cf.create_stack(**options)
        action = "create"
    except cf.exceptions.AlreadyExistsException:
        try:
            cf.update_stack(**options)
            action = "update"
        except cf.exceptions.ClientError as e:
            if "No updates" not in str(e):
                raise
            action = None
    if action:
        cf.get_waiter(f"stack_{action}_complete").wait(
            StackName=STACK, WaiterConfig={"Delay": 5, "MaxAttempts": 90}
        )
    print(cf.describe_stacks(StackName=STACK)["Stacks"][0]["Outputs"][0]["OutputValue"])


if __name__ == "__main__":
    deploy()
